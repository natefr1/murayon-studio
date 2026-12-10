/**
 * Project manifest: `<project>/.murayon/project.json`.
 * Spec: docs/project-format.md. Pure functions only — no IO — so it is testable
 * and usable from frontend, backend and future CLI tools alike.
 */

export const MANIFEST_DIR = '.murayon';
export const MANIFEST_FILE = 'project.json';
export const MANIFEST_VERSION = 1;

export type ProjectType = 'software' | 'engineering' | 'research' | 'mixed';
export const PROJECT_TYPES: ProjectType[] = ['software', 'engineering', 'research', 'mixed'];

export interface Units {
    system: 'SI' | 'imperial' | 'custom';
    length: string;
    mass: string;
    time: string;
    temperature: string;
    angle: string;
}

export interface HistoryEntry {
    time: string; // ISO-8601
    event: string;
    by?: string; // 'user', an agent id, or a tool id
}

export interface ProjectManifest {
    schemaVersion: number;
    id: string;
    name: string;
    type: ProjectType;
    description?: string;
    created: string;
    workspaces: string[];
    units: Units;
    dependencies: { name: string; version?: string; kind?: string }[];
    models: { id: string; path: string; kind?: string }[];
    simulations: { id: string; path: string; solver?: string }[];
    research: { tags?: string[]; notes?: string };
    compute: { minRamGb?: number; gpu?: boolean; remote?: string[] };
    extensions: { id: string; version?: string }[];
    history: HistoryEntry[];
}

export const SI_UNITS: Units = {
    system: 'SI', length: 'm', mass: 'kg', time: 's', temperature: 'K', angle: 'rad'
};

export interface Template {
    id: string;
    label: string;
    type: ProjectType;
    workspaces: string[];
    dirs: string[];
}

export const TEMPLATES: Template[] = [
    {
        id: 'software', label: 'Software project', type: 'software',
        workspaces: ['code'], dirs: ['src', 'tests', 'docs']
    },
    {
        id: 'invention', label: 'Engineering / invention project', type: 'mixed',
        workspaces: ['code', 'cad', 'physics', 'electronics', 'math', 'research', 'compute'],
        dirs: [
            'design/geometry', 'design/assemblies', 'design/materials',
            'simulations/configurations', 'simulations/meshes', 'simulations/results', 'simulations/logs',
            'electronics', 'firmware', 'mathematics', 'research', 'experiments', 'assets', 'exports'
        ]
    },
    {
        id: 'research', label: 'Research notebook', type: 'research',
        workspaces: ['research', 'math'], dirs: ['research', 'experiments', 'mathematics', 'assets']
    },
    { id: 'empty', label: 'Empty (manifest only)', type: 'mixed', workspaces: ['code'], dirs: [] }
];

export function newManifest(name: string, tpl: Template, id: string, now = new Date()): ProjectManifest {
    return {
        schemaVersion: MANIFEST_VERSION,
        id,
        name,
        type: tpl.type,
        created: now.toISOString(),
        workspaces: [...tpl.workspaces],
        units: { ...SI_UNITS },
        dependencies: [],
        models: [],
        simulations: [],
        research: {},
        compute: {},
        extensions: [],
        history: [{ time: now.toISOString(), event: `Project created from template '${tpl.id}'`, by: 'user' }]
    };
}

export interface Issue {
    path: string;
    msg: string;
    severity: 'error' | 'warning';
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';

/**
 * Validates parsed JSON against manifest v1. Returns all issues found instead of
 * throwing on the first, so the Problems view can list them together.
 */
export function validate(raw: unknown, knownWs?: Set<string>): Issue[] {
    const out: Issue[] = [];
    const err = (path: string, msg: string) => out.push({ path, msg, severity: 'error' });
    const warn = (path: string, msg: string) => out.push({ path, msg, severity: 'warning' });

    if (!isObj(raw)) {
        err('$', 'Manifest must be a JSON object');
        return out;
    }
    const m = raw;

    if (m.schemaVersion !== MANIFEST_VERSION) {
        if (typeof m.schemaVersion === 'number' && m.schemaVersion > MANIFEST_VERSION) {
            err('schemaVersion', `Manifest version ${m.schemaVersion} is newer than this Studio supports (${MANIFEST_VERSION})`);
        } else {
            err('schemaVersion', `Expected schemaVersion ${MANIFEST_VERSION}`);
        }
    }
    if (!isStr(m.id) || !m.id) { err('id', 'Missing project id'); }
    if (!isStr(m.name) || !m.name.trim()) { err('name', 'Missing project name'); }
    if (!PROJECT_TYPES.includes(m.type as ProjectType)) {
        err('type', `type must be one of ${PROJECT_TYPES.join(', ')}`);
    }
    if (!isStr(m.created) || isNaN(Date.parse(m.created))) { err('created', 'created must be an ISO-8601 date'); }

    if (!Array.isArray(m.workspaces) || !m.workspaces.every(isStr)) {
        err('workspaces', 'workspaces must be an array of workspace ids');
    } else if (knownWs) {
        m.workspaces.forEach((w, i) => {
            if (!knownWs.has(w as string)) { warn(`workspaces[${i}]`, `Unknown workspace '${w}' (extension not installed?)`); }
        });
    }

    if (!isObj(m.units)) {
        err('units', 'units must be an object');
    } else {
        for (const k of ['length', 'mass', 'time', 'temperature', 'angle']) {
            if (!isStr(m.units[k]) || !(m.units[k] as string)) { err(`units.${k}`, `Missing unit for ${k}`); }
        }
        if (!['SI', 'imperial', 'custom'].includes(m.units.system as string)) {
            err('units.system', 'units.system must be SI, imperial or custom');
        }
    }

    for (const key of ['dependencies', 'models', 'simulations', 'extensions', 'history']) {
        if (m[key] !== undefined && !Array.isArray(m[key])) { err(key, `${key} must be an array`); }
    }
    for (const key of ['models', 'simulations']) {
        const arr = m[key];
        if (Array.isArray(arr)) {
            arr.forEach((e, i) => {
                if (!isObj(e) || !isStr(e.id) || !isStr(e.path)) { err(`${key}[${i}]`, 'Entry needs string id and path'); }
                else if (e.path.startsWith('/') || /^[a-zA-Z]:/.test(e.path) || e.path.split(/[\\/]/).includes('..')) {
                    warn(`${key}[${i}].path`, 'Paths should be relative and stay inside the project');
                }
            });
        }
    }
    if (Array.isArray(m.history)) {
        m.history.forEach((h, i) => {
            if (!isObj(h) || !isStr(h.time) || !isStr(h.event)) { err(`history[${i}]`, 'History entry needs time and event'); }
        });
    }
    return out;
}

/** Parse + validate text. Never throws. */
export function parse(text: string, knownWs?: Set<string>): { manifest?: ProjectManifest; issues: Issue[] } {
    let raw: unknown;
    try {
        raw = JSON.parse(text);
    } catch (e) {
        return { issues: [{ path: '$', msg: `Invalid JSON: ${(e as Error).message}`, severity: 'error' }] };
    }
    const issues = validate(raw, knownWs);
    const ok = !issues.some(i => i.severity === 'error');
    return { manifest: ok ? raw as ProjectManifest : undefined, issues };
}

export const serialize = (m: ProjectManifest): string => JSON.stringify(m, undefined, 2) + '\n';

/** Validates a user-entered project / folder name. Returns an error message or undefined. */
export function checkName(name: string): string | undefined {
    const n = name.trim();
    if (!n) { return 'Name is required'; }
    if (n.length > 80) { return 'Name is too long (max 80)'; }
    if (/[<>:"/\\|?*\x00-\x1f]/.test(n)) { return 'Name contains characters not allowed in folder names'; }
    if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(n)) { return 'Name is reserved on Windows'; }
    if (/[. ]$/.test(n)) { return 'Name cannot end with a dot or space'; }
    return undefined;
}

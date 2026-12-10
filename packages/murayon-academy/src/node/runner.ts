import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { Ex } from '../common/content.js';
import { ToolId, normOut, parseHarness, plan, stripHarness, toolsFor } from '../common/langs.js';
import { RunRes, TestResult } from '../common/run-protocol.js';
import { run } from './proc.js';
import { Toolchains } from './toolchains.js';

const WIN = process.platform === 'win32';
const SKIP = new Set(['.academy-backup', 'out', 'node_modules', '.git', 'target']);
const DEFAULT_TIMEOUT = 10_000;
const COMPILE_TIMEOUT = 90_000;

/** Copies a student folder (top-level work files and subfolders, not build output). */
function copyDir(src: string, dst: string): void {
    if (!fs.existsSync(src)) { return; }
    for (const e of fs.readdirSync(src, { withFileTypes: true })) {
        if (SKIP.has(e.name)) { continue; }
        const a = path.join(src, e.name), b = path.join(dst, e.name);
        if (e.isDirectory()) { fs.mkdirSync(b, { recursive: true }); copyDir(a, b); }
        else if (e.isFile()) { fs.copyFileSync(a, b); }
    }
}

function writeAll(dst: string, files: Record<string, string>): void {
    for (const [n, c] of Object.entries(files)) {
        const p = path.join(dst, n);
        fs.mkdirSync(path.dirname(p), { recursive: true });
        fs.writeFileSync(p, c);
    }
}

function listFiles(dir: string, pre = ''): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e =>
        e.isDirectory() ? (SKIP.has(e.name) ? [] : listFiles(path.join(dir, e.name), pre + e.name + '/')) : [pre + e.name]);
}

const res = (p: Partial<RunRes>): RunRes => ({
    ok: false, phase: 'run', stdout: '', stderr: '', exit: null, ms: 0, timedOut: false, truncated: false, tests: [], ...p
});

/** Script run by the system Node to execute SQL exercises on node:sqlite. Prints JSON rows. */
const SQL_RUNNER = `import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
const db = new DatabaseSync(':memory:');
db.exec(readFileSync('__schema.sql', 'utf8'));
const q = readFileSync(process.argv[2], 'utf8').trim().replace(/;\\s*$/, '');
const rows = db.prepare(q).all().map(r => Object.values(r));
console.log(JSON.stringify(rows));
`;

export class Runner {
    constructor(private tools: Toolchains) { }

    /** Runs an exercise's tests against the student folder `dir`, or the reference solution. */
    async run(ex: Ex, dir: string, reference = false): Promise<RunRes> {
        const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'murayon-run-'));
        try {
            if (reference) { writeAll(tmp, { ...ex.files, ...ex.solution }); } else { copyDir(dir, tmp); }
            const t = ex.test;
            if (t.kind === 'sql') { return await this.sql(ex, tmp); }
            const entry = t.kind === 'harness' ? t.file : ex.main;
            if (t.kind === 'harness') { writeAll(tmp, { [t.file]: t.code, ...(t.extra ?? {}) }); }
            if (entry.endsWith('.ts')) { writeAll(tmp, { 'package.json': '{ "type": "module" }\n' }); }

            const missing = await this.missing(toolsFor(entry));
            if (missing.length) {
                return res({ phase: 'tools', missing, stderr: `Toolchain not found: ${missing.join(', ')}. Open Toolchains to install it.` });
            }
            const timeoutMs = ex.timeoutMs ?? DEFAULT_TIMEOUT;
            const files = listFiles(tmp);
            const steps = plan(entry, files, WIN);
            const compile = steps.filter(s => s.label === 'compile');
            const runs = steps.filter(s => s.label === 'run');

            let ms = 0;
            for (const s of compile) {
                const r = await this.exec(s.tool, s.args, tmp, COMPILE_TIMEOUT);
                ms += r.ms;
                if (r.exit !== 0) {
                    return res({ phase: 'compile', stdout: r.stdout, stderr: r.stderr || r.stdout, exit: r.exit, ms, timedOut: r.timedOut });
                }
            }

            if (t.kind === 'harness') {
                const s = runs[0];
                const r = await this.exec(s.tool, s.args, tmp, timeoutMs);
                const tests = parseHarness(r.stdout);
                if (r.timedOut) { tests.push({ name: 'time limit', ok: false, msg: `Timed out after ${timeoutMs / 1000} s` }); }
                else if (r.exit !== 0 && !tests.some(x => !x.ok)) { tests.push({ name: 'program exit', ok: false, msg: `exited with code ${r.exit}` }); }
                const ok = tests.length > 0 && tests.every(x => x.ok) && r.exit === 0;
                return res({ ok, phase: 'test', stdout: stripHarness(r.stdout), stderr: r.stderr, exit: r.exit, ms: ms + r.ms, timedOut: r.timedOut, truncated: r.truncated, tests });
            }

            // io: same build, one run per case.
            const tests: TestResult[] = [];
            let out = '', err = '', last: number | null = 0, timedOut = false, truncated = false;
            for (const c of t.cases) {
                const s = runs[0];
                const r = await this.exec(s.tool, s.args, tmp, timeoutMs, c.stdin);
                ms += r.ms;
                last = r.exit; timedOut ||= r.timedOut; truncated ||= r.truncated;
                if (!out) { out = r.stdout; err = r.stderr; }
                if (r.timedOut) { tests.push({ name: c.name, ok: false, msg: `Timed out after ${timeoutMs / 1000} s` }); continue; }
                const got = normOut(r.stdout), want = normOut(c.stdout);
                tests.push(got === want ? { name: c.name, ok: true }
                    : { name: c.name, ok: false, msg: `expected ${JSON.stringify(want)}, got ${JSON.stringify(got.slice(0, 300))}` });
            }
            return res({ ok: tests.every(x => x.ok), phase: 'test', stdout: out, stderr: err, exit: last, ms, timedOut, truncated, tests });
        } catch (e) {
            return res({ phase: 'run', stderr: (e as Error).message });
        } finally {
            fs.rmSync(tmp, { recursive: true, force: true });
        }
    }

    private async sql(ex: Ex, tmp: string): Promise<RunRes> {
        const t = ex.test;
        if (t.kind !== 'sql') { throw new Error('not sql'); }
        const missing = await this.missing(['node']);
        if (missing.length) { return res({ phase: 'tools', missing, stderr: 'Toolchain not found: node. Open Toolchains to install it.' }); }
        writeAll(tmp, { '__schema.sql': t.schema, '__sql.mjs': SQL_RUNNER });
        const r = await this.exec('node', ['--no-warnings', '__sql.mjs', ex.main], tmp, ex.timeoutMs ?? DEFAULT_TIMEOUT);
        if (r.exit !== 0) { return res({ phase: 'run', stderr: r.stderr.replace(/^.*node:internal.*$/gm, '').trim(), exit: r.exit, ms: r.ms }); }
        let rows: unknown[][];
        try { rows = JSON.parse(r.stdout.trim()); } catch { return res({ phase: 'run', stderr: 'Could not read query result.', ms: r.ms }); }
        const key = (x: unknown[]) => JSON.stringify(x.map(v => (typeof v === 'bigint' ? Number(v) : v)));
        const got = rows.map(key), want = t.expect.map(key);
        if (!t.ordered) { got.sort(); want.sort(); }
        const same = got.length === want.length && got.every((g, i) => g === want[i]);
        const table = rows.slice(0, 50).map(x => x.join(' | ')).join('\n') + (rows.length > 50 ? `\n… ${rows.length - 50} more rows` : '');
        const tests: TestResult[] = [
            { name: 'row count', ok: got.length === want.length, msg: got.length === want.length ? undefined : `expected ${want.length} rows, got ${got.length}` },
            { name: t.ordered ? 'rows and order' : 'rows', ok: same, msg: same ? undefined : `first expected row: ${want[0] ?? '(none)'}` }
        ];
        return res({ ok: same, phase: 'test', stdout: table, exit: 0, ms: r.ms, tests });
    }

    private async missing(ids: ToolId[]): Promise<ToolId[]> {
        const out: ToolId[] = [];
        for (const id of ids) { if (!(await this.tools.resolve(id))) { out.push(id); } }
        return out;
    }

    private async exec(tool: ToolId | '@prog', args: string[], cwd: string, timeoutMs: number, stdin?: string) {
        if (tool === '@prog') { return run(path.join(cwd, args[0]), args.slice(1), { cwd, timeoutMs, stdin }); }
        const t = await this.tools.resolve(tool);
        return run(t!.bin, [...t!.pre, ...args], { cwd, timeoutMs, stdin });
    }
}

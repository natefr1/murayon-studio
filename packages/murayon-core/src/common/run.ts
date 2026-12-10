/**
 * One-click Run: decides what to execute for the current file / project.
 * Pure (no IO) so it is unit-tested on every platform. The caller supplies
 * what it knows about the folder (marker files, package.json scripts).
 */

export type Shell = 'pwsh' | 'bash';

export interface RunContext {
    /** Absolute path of the file in the active editor, if any. */
    file?: string;
    /** Absolute path of the project root (first workspace folder). */
    root?: string;
    /** Names of files present in the project root (e.g. Cargo.toml, go.mod). */
    rootFiles: string[];
    /** `scripts` from package.json in the root, if present. */
    npmScripts?: Record<string, string>;
    /** Python interpreter inside a local virtualenv, if one exists (absolute path). */
    venvPython?: string;
    shell: Shell;
    /** User overrides: extension (".svl") -> command template using ${file}, ${fileNoExt}, ${dir}, ${root}. */
    custom?: Record<string, string>;
}

export interface RunPlan {
    /** Short label for the Run button, e.g. "wire.py" or "cargo run". */
    label: string;
    /** Working directory. */
    cwd: string;
    /** Command line for the given shell, ready to type into a terminal. */
    command: string;
    /** What kind of target was detected. */
    kind: 'file' | 'project' | 'custom';
}

const base = (p: string) => p.split(/[\\/]/).pop() ?? p;
const dirOf = (p: string) => { const i = Math.max(p.lastIndexOf('/'), p.lastIndexOf('\\')); return i > 0 ? p.slice(0, i) : p; };
const extOf = (p: string) => { const b = base(p); const i = b.lastIndexOf('.'); return i > 0 ? b.slice(i).toLowerCase() : ''; };
const noExt = (p: string) => { const e = extOf(p); return e ? p.slice(0, -e.length) : p; };

/** Quote one argument for the target shell. */
export function q(s: string, shell: Shell): string {
    if (shell === 'pwsh') { return `'${s.replace(/'/g, "''")}'`; }
    return /^[A-Za-z0-9_./:=+-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`;
}

/** Run an executable path (PowerShell needs the call operator). */
const exe = (p: string, shell: Shell) => shell === 'pwsh' ? `& ${q(p, shell)}` : q(p, shell);
/** "a then b, only if a succeeded". */
const then = (a: string, b: string, shell: Shell) => shell === 'pwsh' ? `${a}; if ($?) { ${b} }` : `${a} && ${b}`;
const cd = (dir: string, shell: Shell) => shell === 'pwsh' ? `Set-Location -LiteralPath ${q(dir, shell)}` : `cd ${q(dir, shell)}`;

function fileCommand(file: string, ctx: RunContext): string | undefined {
    const s = ctx.shell;
    const f = q(file, s);
    const out = s === 'pwsh' ? `${noExt(file)}.exe` : noExt(file);
    switch (extOf(file)) {
        case '.py': return `${exe(ctx.venvPython ?? (s === 'pwsh' ? 'python' : 'python3'), s)} ${f}`;
        case '.js': case '.mjs': case '.cjs': return `node ${f}`;
        case '.ts': case '.mts': case '.cts': return `npx --yes tsx ${f}`;
        case '.go': return `go run ${f}`;
        case '.rs': return then(`rustc ${f} -o ${q(out, s)}`, exe(out, s), s);
        case '.c': return then(`gcc ${f} -o ${q(out, s)}`, exe(out, s), s);
        case '.cpp': case '.cc': case '.cxx': return then(`g++ -std=c++20 ${f} -o ${q(out, s)}`, exe(out, s), s);
        case '.java': return `java ${f}`;
        case '.sh': return `bash ${f}`;
        case '.ps1': return s === 'pwsh' ? `& ${f}` : `pwsh -File ${f}`;
        case '.rb': return `ruby ${f}`;
        case '.php': return `php ${f}`;
        case '.lua': return `lua ${f}`;
        case '.html': case '.htm': return s === 'pwsh' ? `Start-Process ${f}` : `xdg-open ${f}`;
        default: return undefined;
    }
}

function expand(tpl: string, file: string | undefined, ctx: RunContext): string {
    const s = ctx.shell;
    return tpl
        .replace(/\$\{file\}/g, file ? q(file, s) : '')
        .replace(/\$\{fileNoExt\}/g, file ? q(noExt(file), s) : '')
        .replace(/\$\{dir\}/g, file ? q(dirOf(file), s) : '')
        .replace(/\$\{root\}/g, ctx.root ? q(ctx.root, s) : '');
}

/** Project-level target, if the root is a recognised project. */
function projectPlan(ctx: RunContext): Omit<RunPlan, 'cwd'> | undefined {
    const has = (n: string) => ctx.rootFiles.includes(n);
    if (has('Cargo.toml')) { return { label: 'cargo run', command: 'cargo run', kind: 'project' }; }
    if (has('go.mod')) { return { label: 'go run .', command: 'go run .', kind: 'project' }; }
    if (has('package.json') && ctx.npmScripts) {
        for (const s of ['dev', 'start', 'serve']) {
            if (ctx.npmScripts[s]) { return { label: `npm run ${s}`, command: `npm run ${s}`, kind: 'project' }; }
        }
    }
    if (has('Makefile')) { return { label: 'make', command: 'make', kind: 'project' }; }
    for (const m of ['main.py', 'app.py', 'manage.py']) {
        if (has(m)) {
            const py = exe(ctx.venvPython ?? (ctx.shell === 'pwsh' ? 'python' : 'python3'), ctx.shell);
            return { label: m, command: m === 'manage.py' ? `${py} manage.py runserver` : `${py} ${m}`, kind: 'project' };
        }
    }
    return undefined;
}

/**
 * Order: user override for the file type > project build system when the file
 * belongs to it (Rust in a Cargo project, Go in a module) > the file itself >
 * the project's default target. Returns undefined if nothing is runnable.
 */
export function planRun(ctx: RunContext): RunPlan | undefined {
    const file = ctx.file;
    const s = ctx.shell;
    const wrap = (p: Omit<RunPlan, 'cwd' | 'command'> & { command: string }, cwd: string): RunPlan =>
        ({ ...p, cwd, command: then(cd(cwd, s), p.command, s) });

    if (file) {
        const ext = extOf(file);
        const tpl = ctx.custom?.[ext];
        if (tpl) { return wrap({ label: base(file), command: expand(tpl, file, ctx), kind: 'custom' }, dirOf(file)); }
        const proj = ctx.root ? projectPlan(ctx) : undefined;
        if (proj && ctx.root && ((ext === '.rs' && proj.label === 'cargo run') || (ext === '.go' && proj.label === 'go run .'))) {
            return wrap(proj, ctx.root);
        }
        const cmd = fileCommand(file, ctx);
        if (cmd) { return wrap({ label: base(file), command: cmd, kind: 'file' }, dirOf(file)); }
    }
    if (ctx.root) {
        const proj = projectPlan(ctx);
        if (proj) { return wrap(proj, ctx.root); }
    }
    return undefined;
}

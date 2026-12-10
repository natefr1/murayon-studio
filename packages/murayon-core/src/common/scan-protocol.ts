/** Backend scan of the project for the dashboard (TODO/FIXME markers, size). */

export const SCAN_PATH = '/services/murayon/scan';
export const ScanService = Symbol('ScanService');

export interface Todo {
    file: string;     // absolute path
    rel: string;      // path relative to root, forward slashes
    line: number;     // 0-based
    tag: string;      // TODO | FIXME | HACK | BUG
    text: string;
}

export interface ScanResult {
    todos: Todo[];
    files: number;        // text files scanned
    truncated: boolean;   // hit a limit
    ms: number;
}

export interface ScanService {
    scan(root: string): Promise<ScanResult>;
}

export const SKIP_DIRS = new Set([
    '.git', 'node_modules', 'dist', 'build', 'out', 'target', 'lib', '.venv', 'venv', '__pycache__',
    '.next', '.cache', 'coverage', 'plugins', '.theia', 'bin', 'obj', '.idea', '.vscode-test'
]);

const TEXT_EXT = /\.(c|cc|cpp|cxx|h|hpp|rs|go|py|js|jsx|mjs|cjs|ts|tsx|java|kt|cs|rb|php|lua|sh|ps1|swift|scala|sql|html|css|scss|vue|svelte|md|txt|toml|yaml|yml|json|svl|v|sv|vhd|vhdl|asm|s|cmake|gd|zig|dart|ex|exs|r|m|jl)$/i;
export const isTextFile = (name: string) => TEXT_EXT.test(name) || /^(Makefile|Dockerfile|CMakeLists\.txt)$/.test(name);

const TAG = /\b(TODO|FIXME|HACK|BUG)\b[:(\s-]*(.*)$/;

/** Finds marker comments in one file's text. */
export function findTodos(text: string, file: string, rel: string): Todo[] {
    const out: Todo[] = [];
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
        const m = TAG.exec(lines[i]);
        if (m) {
            out.push({ file, rel, line: i, tag: m[1], text: m[2].replace(/\s*(\*\/|-->)\s*$/, '').trim().slice(0, 160) });
        }
    }
    return out;
}

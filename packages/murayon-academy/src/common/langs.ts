import { LangId } from './content.js';

/** A tool the runner needs, found by trying candidates in order. */
export type ToolId = 'python' | 'node' | 'tsc' | 'cc' | 'cxx' | 'javac' | 'java' | 'rustc' | 'swiftc' | 'lua' | 'bash' | 'svl' | 'git';

export interface Candidate { bin: string; args?: string[]; win?: boolean; posix?: boolean; }

export interface ToolDef {
    id: ToolId;
    name: string;
    candidates: Candidate[];
    version: string[];        // args that print a version
    install: { win: string; linux: string };
    note?: string;
}

const W = { win: true }, P = { posix: true };

export const TOOLS: Record<ToolId, ToolDef> = {
    python: {
        id: 'python', name: 'Python 3', version: ['--version'],
        candidates: [{ bin: 'py', args: ['-3'], ...W }, { bin: 'python3' }, { bin: 'python' }],
        install: { win: 'winget install -e --id Python.Python.3.12', linux: 'sudo apt install python3' }
    },
    node: {
        id: 'node', name: 'Node.js', version: ['--version'], candidates: [{ bin: 'node' }],
        install: { win: 'winget install -e --id OpenJS.NodeJS.LTS', linux: 'sudo apt install nodejs' }
    },
    tsc: {
        id: 'tsc', name: 'TypeScript compiler', version: ['--version'],
        candidates: [{ bin: 'tsc.cmd', ...W }, { bin: 'tsc' }],
        install: { win: 'npm install -g typescript', linux: 'npm install -g typescript' }
    },
    cc: {
        id: 'cc', name: 'C compiler', version: ['--version'],
        candidates: [{ bin: 'gcc' }, { bin: 'clang' }],
        install: { win: 'winget install -e --id BrechtSanders.WinLibs.POSIX.UCRT   (GCC + MinGW-w64)', linux: 'sudo apt install build-essential' },
        note: 'GCC or Clang. On Windows, WinLibs gives gcc/g++ plus gdb on PATH.'
    },
    cxx: {
        id: 'cxx', name: 'C++ compiler', version: ['--version'],
        candidates: [{ bin: 'g++' }, { bin: 'clang++' }],
        install: { win: 'winget install -e --id BrechtSanders.WinLibs.POSIX.UCRT', linux: 'sudo apt install build-essential' }
    },
    javac: {
        id: 'javac', name: 'Java compiler (JDK 21+)', version: ['-version'], candidates: [{ bin: 'javac' }],
        install: { win: 'winget install -e --id EclipseAdoptium.Temurin.21.JDK', linux: 'sudo apt install openjdk-21-jdk' }
    },
    java: {
        id: 'java', name: 'Java runtime', version: ['-version'], candidates: [{ bin: 'java' }],
        install: { win: 'winget install -e --id EclipseAdoptium.Temurin.21.JDK', linux: 'sudo apt install openjdk-21-jdk' }
    },
    rustc: {
        id: 'rustc', name: 'Rust (rustc + cargo)', version: ['--version'], candidates: [{ bin: 'rustc' }],
        install: { win: 'winget install -e --id Rustlang.Rustup   (then: rustup default stable)', linux: 'curl --proto =https -sSf https://sh.rustup.rs | sh' },
        note: 'On Windows rustc links with the Visual Studio Build Tools, which MURAYON Studio already needs.'
    },
    swiftc: {
        id: 'swiftc', name: 'Swift', version: ['--version'], candidates: [{ bin: 'swiftc' }],
        install: { win: 'winget install -e --id Swift.Toolchain', linux: 'see swift.org/install/linux' },
        note: 'Core Swift runs on Windows. SwiftUI / iOS labs need macOS and are marked "Mac".'
    },
    lua: {
        id: 'lua', name: 'Lua 5.4', version: ['-v'], candidates: [{ bin: 'lua' }, { bin: 'lua5.4' }, { bin: 'lua54' }],
        install: { win: 'winget install -e --id DEVCOM.Lua', linux: 'sudo apt install lua5.4' }
    },
    bash: {
        id: 'bash', name: 'Bash', version: ['--version'],
        // Git Bash first: on Windows, bare `bash` is usually WSL's launcher.
        candidates: [
            { bin: 'C:\\Program Files\\Git\\bin\\bash.exe', ...W },
            { bin: 'C:\\Program Files\\Git\\usr\\bin\\bash.exe', ...W },
            { bin: 'bash', ...P }
        ],
        install: { win: 'winget install -e --id Git.Git   (provides Git Bash)', linux: 'preinstalled' }
    },
    svl: {
        id: 'svl', name: 'SVL 0.8.7', version: ['--version'], candidates: [{ bin: 'svl' }],
        install: { win: 'Set the SVL path in Academy Settings (academy.svl.path)', linux: 'Set the SVL path in Academy Settings (academy.svl.path)' },
        note: 'SVL lessons are checked against the pinned SVL toolchain.'
    },
    git: {
        id: 'git', name: 'Git', version: ['--version'], candidates: [{ bin: 'git' }],
        install: { win: 'winget install -e --id Git.Git', linux: 'sudo apt install git' }
    }
};

/** Which tools each language needs. SQL runs on Node's built-in node:sqlite (Node ≥ 22.13); HTML/CSS checks run on Node. */
export const LANG_TOOLS: Record<LangId, ToolId[]> = {
    python: ['python'], javascript: ['node'], typescript: ['tsc', 'node'], c: ['cc'], cpp: ['cxx'],
    java: ['javac', 'java'], rust: ['rustc'], swift: ['swiftc'], lua: ['lua'], bash: ['bash'], svl: ['svl'],
    sql: ['node'], html: ['node'], css: ['node']
};

export const LANG_NAMES: Record<LangId, string> = {
    python: 'Python', javascript: 'JavaScript', typescript: 'TypeScript', c: 'C', cpp: 'C++', java: 'Java',
    rust: 'Rust', swift: 'Swift', lua: 'Lua', bash: 'Bash', svl: 'SVL', sql: 'SQL', html: 'HTML', css: 'CSS'
};

/** Monaco language ids for the editor. */
export const MONACO_LANG: Record<LangId, string> = {
    python: 'python', javascript: 'javascript', typescript: 'typescript', c: 'c', cpp: 'cpp', java: 'java',
    rust: 'rust', swift: 'swift', lua: 'lua', bash: 'shellscript', svl: 'plaintext', sql: 'sql', html: 'html', css: 'css'
};

/** One process to run. `tool` is resolved to a binary by the toolchain scan; '@prog' is the built executable. */
export interface Step { tool: ToolId | '@prog'; args: string[]; stdin?: string; label: 'compile' | 'run'; }

const ext = (f: string) => f.slice(f.lastIndexOf('.')).toLowerCase();
const base = (f: string) => f.slice(0, f.lastIndexOf('.'));

/**
 * Build-and-run plan for `entry` (a test harness, or the student's main file for io tests).
 * `files` = every file in the run directory. Chosen by the entry's extension, so a HTML
 * lesson can ship a Node harness (test.mjs).
 */
export function plan(entry: string, files: string[], win: boolean, stdin?: string): Step[] {
    // Name the output explicitly: rustc and swiftc do not add .exe on Windows the way gcc does.
    const exe = win ? 'prog.exe' : 'prog';
    const prog = win ? 'prog.exe' : './prog';
    const of = (e: string) => files.filter(f => ext(f) === e);
    switch (ext(entry)) {
        case '.py': return [{ tool: 'python', args: ['-X', 'utf8', entry], stdin, label: 'run' }];
        case '.mjs': case '.js': return [{ tool: 'node', args: [entry], stdin, label: 'run' }];
        case '.ts': return [
            { tool: 'tsc', args: ['--strict', '--target', 'es2022', '--module', 'nodenext', '--moduleResolution', 'nodenext', '--outDir', 'out', ...of('.ts')], label: 'compile' },
            { tool: 'node', args: [`out/${base(entry)}.js`], stdin, label: 'run' }
        ];
        case '.c': return [
            { tool: 'cc', args: ['-std=c17', '-Wall', '-Wextra', '-g', entry, '-o', exe, '-lm'], label: 'compile' },
            { tool: '@prog', args: [prog], stdin, label: 'run' }
        ];
        case '.cpp': return [
            { tool: 'cxx', args: ['-std=c++20', '-Wall', '-Wextra', '-g', entry, '-o', exe], label: 'compile' },
            { tool: '@prog', args: [prog], stdin, label: 'run' }
        ];
        case '.java': return [
            { tool: 'javac', args: ['-encoding', 'UTF-8', '-d', 'out', ...of('.java')], label: 'compile' },
            { tool: 'java', args: ['-cp', 'out', base(entry)], stdin, label: 'run' }
        ];
        case '.rs': return [
            { tool: 'rustc', args: ['--edition', '2021', '-g', entry, '-o', exe], label: 'compile' },
            { tool: '@prog', args: [prog], stdin, label: 'run' }
        ];
        case '.swift': return [
            { tool: 'swiftc', args: ['-o', exe, ...of('.swift')], label: 'compile' },
            { tool: '@prog', args: [prog], stdin, label: 'run' }
        ];
        case '.lua': return [{ tool: 'lua', args: [entry], stdin, label: 'run' }];
        case '.sh': return [{ tool: 'bash', args: [entry], stdin, label: 'run' }];
        case '.svl': return [{ tool: 'svl', args: ['run', entry], stdin, label: 'run' }];
        default: throw new Error(`No runner for '${entry}'`);
    }
}

/** Tools a plan needs, for "toolchain missing" checks before running. */
export function toolsFor(entry: string): ToolId[] {
    return [...new Set(plan(entry, [entry], false).map(s => s.tool).filter((t): t is ToolId => t !== '@prog'))];
}

/** Parses harness output lines `@@PASS name` / `@@FAIL name :: message`. */
export interface TestResult { name: string; ok: boolean; msg?: string; }
export function parseHarness(out: string): TestResult[] {
    const res: TestResult[] = [];
    for (const raw of out.split(/\r?\n/)) {
        const line = raw.trim();
        if (line.startsWith('@@PASS ')) { res.push({ name: line.slice(7).trim(), ok: true }); }
        else if (line.startsWith('@@FAIL ')) {
            const rest = line.slice(7);
            const i = rest.indexOf(' :: ');
            res.push(i < 0 ? { name: rest.trim(), ok: false } : { name: rest.slice(0, i).trim(), ok: false, msg: rest.slice(i + 4) });
        }
    }
    return res;
}

/** Strips harness marker lines so the student sees only their own output. */
export function stripHarness(out: string): string {
    return out.split(/\r?\n/).filter(l => !/^\s*@@(PASS|FAIL) /.test(l)).join('\n');
}

export function normOut(s: string): string {
    return s.replace(/\r\n/g, '\n').split('\n').map(l => l.trimEnd()).join('\n').trim();
}

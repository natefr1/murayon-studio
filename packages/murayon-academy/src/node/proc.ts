import { spawn, spawnSync } from 'node:child_process';

export const OUT_CAP = 64 * 1024;

export interface ProcRes {
    stdout: string;
    stderr: string;
    exit: number | null;
    ms: number;
    timedOut: boolean;
    truncated: boolean;
    notFound?: boolean;
}

export interface ProcOpts { cwd: string; stdin?: string; timeoutMs: number; env?: NodeJS.ProcessEnv; cap?: number; }

const WIN = process.platform === 'win32';

/** Kills the whole process tree (student programs may spawn children). */
function killTree(pid: number | undefined): void {
    if (!pid) { return; }
    try {
        if (WIN) { spawnSync('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true }); }
        else { process.kill(-pid, 'SIGKILL'); }
    } catch { /* already gone */ }
}

/** Runs one process with a time limit and capped output. Never throws. */
export function run(bin: string, args: string[], o: ProcOpts): Promise<ProcRes> {
    const cap = o.cap ?? OUT_CAP;
    const t0 = Date.now();
    return new Promise(resolve => {
        let out = '', err = '', truncated = false, timedOut = false, done = false;
        const add = (cur: string, chunk: Buffer): string => {
            if (cur.length >= cap) { truncated = true; return cur; }
            const s = cur + chunk.toString('utf8');
            if (s.length > cap) { truncated = true; return s.slice(0, cap); }
            return s;
        };
        let p;
        try {
            p = spawn(bin, args, {
                cwd: o.cwd, env: { ...process.env, PYTHONIOENCODING: 'utf-8', ...o.env },
                detached: !WIN, windowsHide: true, shell: WIN && /\.(cmd|bat)$/i.test(bin)
            });
        } catch (e) {
            resolve({ stdout: '', stderr: String(e), exit: null, ms: 0, timedOut: false, truncated: false, notFound: true });
            return;
        }
        const finish = (exit: number | null, extra?: Partial<ProcRes>) => {
            if (done) { return; }
            done = true;
            clearTimeout(timer);
            if (truncated) { out += '\n… output truncated (64 KB limit)'; }
            resolve({ stdout: out, stderr: err, exit, ms: Date.now() - t0, timedOut, truncated, ...extra });
        };
        const timer = setTimeout(() => { timedOut = true; killTree(p.pid); finish(null); }, o.timeoutMs);
        p.stdout.on('data', (c: Buffer) => { out = add(out, c); if (out.length >= cap) { killTree(p.pid); } });
        p.stderr.on('data', (c: Buffer) => { err = add(err, c); });
        p.on('error', (e: NodeJS.ErrnoException) => finish(null, e.code === 'ENOENT' ? { notFound: true, stderr: `Not found: ${bin}` } : { stderr: e.message }));
        p.on('close', code => finish(code));
        if (o.stdin !== undefined) { p.stdin.end(o.stdin); } else { p.stdin.end(); }
    });
}

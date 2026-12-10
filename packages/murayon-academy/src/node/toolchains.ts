import * as fs from 'node:fs';
import * as os from 'node:os';
import { TOOLS, ToolId } from '../common/langs.js';
import { Toolchain } from '../common/run-protocol.js';
import { run } from './proc.js';

const WIN = process.platform === 'win32';

export interface Resolved { bin: string; pre: string[]; }

/** Finds each tool on this machine. Results are cached until refresh. */
export class Toolchains {
    private cache?: Map<ToolId, Toolchain & { pre?: string[] }>;
    svl?: string;     // user-set path to the SVL CLI

    async scan(refresh = false): Promise<Toolchain[]> {
        if (this.cache && !refresh) { return [...this.cache.values()].map(strip); }
        const m = new Map<ToolId, Toolchain & { pre?: string[] }>();
        await Promise.all(Object.values(TOOLS).map(async t => {
            const cands = t.id === 'svl' && this.svl ? [{ bin: this.svl }] : t.candidates.filter(c => (WIN ? !c.posix : !c.win));
            const row: Toolchain & { pre?: string[] } = { id: t.id, name: t.name, found: false, install: WIN ? t.install.win : t.install.linux, note: t.note };
            for (const c of cands) {
                if (c.bin.includes('\\') && !fs.existsSync(c.bin)) { continue; }
                const r = await run(c.bin, [...(c.args ?? []), ...t.version], { cwd: os.tmpdir(), timeoutMs: 8000 });
                if (r.notFound || r.timedOut || r.exit === null) { continue; }
                const v = (r.stdout + '\n' + r.stderr).split(/\r?\n/).map(s => s.trim()).find(l => l && !l.startsWith('Picked up')) ?? '';
                // Windows ships a python.exe stub that opens the Store; it exits non-zero with no version.
                if (t.id === 'python' && !/Python 3/.test(v)) { continue; }
                Object.assign(row, { found: true, bin: c.bin, version: v, pre: c.args ?? [] });
                break;
            }
            m.set(t.id, row);
        }));
        this.cache = m;
        return [...m.values()].map(strip);
    }

    async resolve(id: ToolId): Promise<Resolved | undefined> {
        if (!this.cache) { await this.scan(); }
        const t = this.cache!.get(id);
        return t?.found && t.bin ? { bin: t.bin, pre: t.pre ?? [] } : undefined;
    }
}

function strip(t: Toolchain & { pre?: string[] }): Toolchain {
    const { pre: _pre, ...rest } = t;
    return rest;
}

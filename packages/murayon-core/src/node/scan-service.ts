import { injectable } from '@theia/core/shared/inversify';
import { promises as fs } from 'node:fs';
import * as path from 'node:path';
import { findTodos, isTextFile, ScanResult, ScanService, SKIP_DIRS, Todo } from '../common/scan-protocol.js';

const MAX_FILES = 5000;
const MAX_BYTES = 512 * 1024;
const MAX_TODOS = 300;

/** Walks the project once per request; skips build output, dependencies and large files. */
@injectable()
export class ScanServiceImpl implements ScanService {
    async scan(root: string): Promise<ScanResult> {
        const t0 = Date.now();
        const todos: Todo[] = [];
        let files = 0;
        let truncated = false;
        const stack = [root];
        while (stack.length) {
            const dir = stack.pop()!;
            let ents;
            try { ents = await fs.readdir(dir, { withFileTypes: true }); } catch { continue; }
            for (const e of ents) {
                const p = path.join(dir, e.name);
                if (e.isDirectory()) {
                    if (!SKIP_DIRS.has(e.name) && !e.name.startsWith('.')) { stack.push(p); }
                    continue;
                }
                if (!e.isFile() || !isTextFile(e.name)) { continue; }
                if (++files > MAX_FILES || todos.length >= MAX_TODOS) { truncated = true; break; }
                try {
                    const st = await fs.stat(p);
                    if (st.size > MAX_BYTES) { continue; }
                    const text = await fs.readFile(p, 'utf8');
                    const rel = path.relative(root, p).split(path.sep).join('/');
                    todos.push(...findTodos(text, p, rel));
                } catch { /* unreadable: skip */ }
            }
            if (truncated) { break; }
        }
        return { todos: todos.slice(0, MAX_TODOS), files: Math.min(files, MAX_FILES), truncated, ms: Date.now() - t0 };
    }
}

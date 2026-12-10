import * as fs from 'node:fs';
import * as path from 'node:path';
import { Store, emptyStore } from '../common/progress.js';

/**
 * Progress lives in one JSON file, written atomically (temp file + rename) and
 * serialized through a queue. Unknown lesson ids are kept untouched.
 */
export class JsonFile<T> {
    private q: Promise<void> = Promise.resolve();
    private data?: T;

    constructor(readonly file: string, private init: () => T) { }

    get(): T {
        if (!this.data) {
            try {
                this.data = { ...this.init(), ...JSON.parse(fs.readFileSync(this.file, 'utf8')) };
            } catch (e) {
                if (fs.existsSync(this.file)) {
                    // Never silently discard progress: keep the unreadable file beside the new one.
                    fs.copyFileSync(this.file, `${this.file}.corrupt-${Date.now()}`);
                    console.error(`[academy] ${this.file} unreadable, kept a copy:`, e);
                }
                this.data = this.init();
            }
        }
        return this.data!;
    }

    update(fn: (d: T) => void): Promise<void> {
        fn(this.get());
        return this.flush();
    }

    flush(): Promise<void> {
        const snap = JSON.stringify(this.data, null, 1);
        this.q = this.q.then(() => {
            fs.mkdirSync(path.dirname(this.file), { recursive: true });
            const tmp = `${this.file}.tmp`;
            fs.writeFileSync(tmp, snap);
            fs.renameSync(tmp, this.file);
        }).catch(e => console.error('[academy] save failed:', e));
        return this.q;
    }
}

export const progressFile = (dir: string) => new JsonFile<Store>(path.join(dir, 'progress.json'), emptyStore);

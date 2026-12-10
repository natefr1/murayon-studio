import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as zlib from 'node:zlib';
import { Catalog, Course, Ex, Lesson, Project } from '../common/content.js';
import { ContentUpdate } from '../common/run-protocol.js';

/**
 * Content comes from two places; the newer bundle version wins:
 *  - bundled: academy-content/ shipped with the app (folders: <course>/course.json, <course>/lessons/*.json)
 *  - downloaded: ~/.murayon-academy/content/bundle.json.gz (content updates, no reinstall)
 */
/** Content lives on a prerelease tagged 'content' so it never becomes the app's 'latest' release. */
export const FEED = 'https://github.com/natefr1/murayon-academy-releases/releases/download/content/content.json';

export interface Bundle { version: string; courses: Course[]; lessons: Lesson[]; projects: Project[]; }

export function readFolder(root: string): Bundle {
    const meta = JSON.parse(fs.readFileSync(path.join(root, 'bundle.json'), 'utf8')) as { version: string };
    const courses: Course[] = [], lessons: Lesson[] = [], projects: Project[] = [];
    const pd = path.join(root, 'projects');
    if (fs.existsSync(pd)) {
        for (const f of fs.readdirSync(pd).filter(f => f.endsWith('.json')).sort()) { projects.push(JSON.parse(fs.readFileSync(path.join(pd, f), 'utf8'))); }
    }
    for (const d of fs.readdirSync(root, { withFileTypes: true })) {
        const cf = path.join(root, d.name, 'course.json');
        if (!d.isDirectory() || !fs.existsSync(cf)) { continue; }
        courses.push(JSON.parse(fs.readFileSync(cf, 'utf8')));
        const ld = path.join(root, d.name, 'lessons');
        if (!fs.existsSync(ld)) { continue; }
        for (const f of fs.readdirSync(ld).filter(f => f.endsWith('.json')).sort()) {
            lessons.push(JSON.parse(fs.readFileSync(path.join(ld, f), 'utf8')));
        }
    }
    return { version: meta.version, courses, lessons, projects };
}

/** Bundle versions are 'YYYY.MM.DD-n'; compare numerically part by part. */
export function newer(a: string, b: string): boolean {
    const p = (v: string) => v.split(/[.-]/).map(Number);
    const x = p(a), y = p(b);
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
        if ((x[i] ?? 0) !== (y[i] ?? 0)) { return (x[i] ?? 0) > (y[i] ?? 0); }
    }
    return false;
}

export class ContentService {
    private cat?: Catalog;
    private exIndex = new Map<string, { ex: Ex; lesson: Lesson }>();
    private pending?: { version: string; notes?: string; url: string; sha256: string };

    constructor(private bundled: string | undefined, private userDir: string) { }

    private get dl(): string { return path.join(this.userDir, 'content', 'bundle.json.gz'); }

    private load(): Bundle {
        let best: Bundle | undefined;
        if (this.bundled && fs.existsSync(path.join(this.bundled, 'bundle.json'))) {
            try { best = readFolder(this.bundled); } catch (e) { console.error('[academy] bundled content unreadable:', e); }
        }
        if (fs.existsSync(this.dl)) {
            try {
                const b = JSON.parse(zlib.gunzipSync(fs.readFileSync(this.dl)).toString('utf8')) as Bundle;
                if (!best || newer(b.version, best.version)) { best = b; }
            } catch (e) { console.error('[academy] downloaded content unreadable, using bundled:', e); }
        }
        return best ?? { version: '0', courses: [], lessons: [], projects: [] };
    }

    catalog(): Catalog {
        if (!this.cat) {
            const b = this.load();
            const lessons: Record<string, Lesson> = {};
            this.exIndex.clear();
            for (const l of b.lessons) {
                if (l.draft) { continue; }
                lessons[l.id] = l;
                for (const ex of l.exercises) { this.exIndex.set(ex.id, { ex, lesson: l }); }
            }
            const order = ['foundations', 'python', 'bash', 'sql', 'html', 'css', 'javascript', 'typescript', 'cpp', 'c', 'rust', 'java', 'swift', 'lua', 'svl', 'cs', 'debugging', 'interview'];
            const courses = [...b.courses].sort((x, y) => (order.indexOf(x.id) + 1 || 99) - (order.indexOf(y.id) + 1 || 99));
            this.cat = { courses, lessons, projects: b.projects ?? [], version: b.version };
        }
        return this.cat;
    }

    ex(id: string): { ex: Ex; lesson: Lesson } | undefined {
        this.catalog();
        return this.exIndex.get(id);
    }

    async check(): Promise<ContentUpdate> {
        try {
            const r = await fetch(FEED, { redirect: 'follow' });
            if (r.status === 404) { return { available: false }; }
            if (!r.ok) { return { available: false, error: `HTTP ${r.status}` }; }
            const m = await r.json() as { version: string; notes?: string; url: string; sha256: string };
            if (!newer(m.version, this.catalog().version)) { return { available: false, version: m.version }; }
            this.pending = m;
            return { available: true, version: m.version, notes: m.notes };
        } catch (e) {
            return { available: false, error: (e as Error).message };
        }
    }

    async install(): Promise<ContentUpdate> {
        const m = this.pending;
        if (!m) { return { available: false }; }
        try {
            const r = await fetch(m.url, { redirect: 'follow' });
            if (!r.ok) { return { available: true, error: `Download failed: HTTP ${r.status}` }; }
            const buf = Buffer.from(await r.arrayBuffer());
            const sum = crypto.createHash('sha256').update(buf).digest('hex');
            if (sum !== m.sha256) { return { available: true, error: 'Download failed its checksum; nothing was changed.' }; }
            JSON.parse(zlib.gunzipSync(buf).toString('utf8'));   // must parse before replacing anything
            fs.mkdirSync(path.dirname(this.dl), { recursive: true });
            fs.writeFileSync(`${this.dl}.tmp`, buf);
            fs.renameSync(`${this.dl}.tmp`, this.dl);
            this.cat = undefined;
            this.pending = undefined;
            return { available: false, version: m.version, notes: m.notes };
        } catch (e) {
            return { available: true, error: (e as Error).message };
        }
    }
}

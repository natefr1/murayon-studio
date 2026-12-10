import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { spawn } from 'node:child_process';
import { inject, injectable } from '@theia/core/shared/inversify';
import { KeyStoreService } from '@theia/core/lib/common/key-store';
import { Catalog } from '../common/content.js';
import { Attempt, Store } from '../common/progress.js';
import { Grade4, grade, newCard, revive } from '../common/review.js';
import {
    AcademyService, AiSettings, ChatMsg, ContentUpdate, GhDevice, GhStatus, ProjectInfo, PublishRes, RunReq, RunRes, Toolchain, TutorMode
} from '../common/run-protocol.js';
import { chat, PROVIDERS } from './ai.js';
import { ContentService } from './content-service.js';
import { GitHub, Secrets } from './github.js';
import { review, scaffold } from './projects.js';
import { Runner } from './runner.js';
import { JsonFile, progressFile } from './store.js';
import { Toolchains } from './toolchains.js';

const KS = 'murayon-academy';

interface Settings { ai: AiSettings; svl?: string; }

/** Where academy data lives. Student code goes in Documents so it is usable outside the app. */
export const DATA_DIR = path.join(os.homedir(), '.murayon-academy');
export const WORK_DIR = path.join(os.homedir(), 'Documents', 'MURAYON Academy');

/** Bundled content: set by the app's main script; falls back to the repo checkout in development. */
function bundledContent(): string | undefined {
    if (process.env.MURAYON_ACADEMY_CONTENT) { return process.env.MURAYON_ACADEMY_CONTENT; }
    let d = process.cwd();
    for (let i = 0; i < 5; i++) {
        const c = path.join(d, 'academy-content');
        if (fs.existsSync(path.join(c, 'bundle.json'))) { return c; }
        d = path.dirname(d);
    }
    return undefined;
}

@injectable()
export class AcademyServiceImpl implements AcademyService {
    @inject(KeyStoreService) protected keys!: KeyStoreService;

    private tools = new Toolchains();
    private runner = new Runner(this.tools);
    private content = new ContentService(bundledContent(), DATA_DIR);
    private db = progressFile(DATA_DIR);
    private cfg = new JsonFile<Settings>(path.join(DATA_DIR, 'settings.json'), () => ({ ai: { provider: 'groq', model: PROVIDERS.groq.model } }));
    private secrets: Secrets = {
        get: k => this.keys.getPassword(KS, k),
        set: (k, v) => this.keys.setPassword(KS, k, v),
        del: async k => { await this.keys.deletePassword(KS, k); }
    };
    private gh = new GitHub(this.secrets, async () => (await this.tools.resolve('git'))?.bin);

    constructor() {
        this.tools.svl = this.cfg.get().svl;
    }

    async catalog(): Promise<Catalog> { return this.content.catalog(); }
    async store(): Promise<Store> { return this.db.get(); }
    async root(): Promise<string> { return WORK_DIR; }

    async record(a: Attempt): Promise<void> {
        await this.db.update(s => { s.attempts.push({ ...a, at: a.at || Date.now() }); });
    }
    async saveQuiz(lesson: string, answers: number[]): Promise<void> { await this.db.update(s => { s.quiz[lesson] = answers; }); }
    async markSeen(lesson: string): Promise<void> { await this.db.update(s => { s.seen[lesson] = Date.now(); }); }

    async gradeCard(card: string, g: Grade4): Promise<void> {
        await this.db.update(s => {
            const c = s.cards[card] ? revive(s.cards[card]) : newCard();
            s.cards[card] = grade(c, g);
        });
    }

    async exportBackup(): Promise<string> {
        const f = path.join(WORK_DIR, `academy-backup-${new Date().toISOString().slice(0, 10)}.json`);
        fs.mkdirSync(WORK_DIR, { recursive: true });
        fs.writeFileSync(f, JSON.stringify(this.db.get(), null, 1));
        return f;
    }

    private exDir(id: string): string {
        const hit = this.content.ex(id);
        if (!hit) { throw new Error(`Unknown exercise '${id}'`); }
        const short = id.slice(hit.lesson.id.length + 1) || id;
        return path.join(WORK_DIR, hit.lesson.course, hit.lesson.id, short);
    }

    async prepare(id: string): Promise<string> {
        const { ex } = this.content.ex(id)!;
        const dir = this.exDir(id);
        for (const [n, c] of Object.entries(ex.files)) {
            const f = path.join(dir, n);
            if (fs.existsSync(f)) { continue; }   // never overwrite the student's work
            fs.mkdirSync(path.dirname(f), { recursive: true });
            fs.writeFileSync(f, c);
        }
        return dir;
    }

    async reset(id: string): Promise<string> {
        const { ex } = this.content.ex(id)!;
        const dir = this.exDir(id);
        const bak = path.join(dir, '.academy-backup', String(Date.now()));
        for (const n of Object.keys(ex.files)) {
            const f = path.join(dir, n);
            if (fs.existsSync(f)) { fs.mkdirSync(path.dirname(path.join(bak, n)), { recursive: true }); fs.renameSync(f, path.join(bak, n)); }
        }
        return this.prepare(id);
    }

    async run(req: RunReq): Promise<RunRes> {
        const hit = this.content.ex(req.ex);
        if (!hit) { throw new Error(`Unknown exercise '${req.ex}'`); }
        return this.runner.run(hit.ex, req.dir, req.reference);
    }

    async runDemo(lesson: string): Promise<RunRes> {
        const l = this.content.catalog().lessons[lesson];
        if (!l?.demo) { throw new Error('This lesson has no demonstration.'); }
        const d = l.demo;
        const r = await this.runner.run({
            id: `${lesson}-demo`, kind: 'guided', title: 'demo', prompt: '', lang: d.lang, main: d.file,
            files: { [d.file]: d.code }, solution: { [d.file]: d.code }, hints: [],
            test: { kind: 'io', cases: [{ name: 'demo', stdin: '', stdout: '' }] }
        }, '', true);
        return { ...r, ok: r.phase === 'test' && r.exit === 0, tests: [] };
    }

    async toolchains(refresh?: boolean): Promise<Toolchain[]> { return this.tools.scan(refresh); }

    async svlPath(p?: string): Promise<string | undefined> {
        if (p !== undefined) {
            await this.cfg.update(s => { s.svl = p || undefined; });
            this.tools.svl = p || undefined;
            await this.tools.scan(true);
        }
        return this.cfg.get().svl;
    }

    ghStatus(): Promise<GhStatus> { return this.gh.status(); }
    ghStart(clientId: string): Promise<GhDevice> { return this.gh.start(clientId); }
    ghPoll(deviceCode: string) { return this.gh.poll(deviceCode); }
    ghLogout(): Promise<void> { return this.gh.logout(); }

    async publish(dir: string, repo: string, message: string, isPrivate: boolean): Promise<PublishRes> {
        const r = await this.gh.publish(dir, repo, message, isPrivate);
        if (r.ok) {
            const id = this.projectIdOf(dir);
            if (id) { await this.db.update(s => { s.projects[id] = { ...(s.projects[id] ?? { id, dir, milestone: 0 }), repo }; }); }
        }
        return r;
    }

    async release(dir: string, repo: string, tag: string, notes: string): Promise<PublishRes> {
        const r = await this.gh.release(dir, repo, tag, notes);
        const id = this.projectIdOf(dir);
        if (r.ok && id) { await this.db.update(s => { const p = s.projects[id]; if (p) { p.released = [...(p.released ?? []), tag]; } }); }
        return r;
    }

    private projectIdOf(dir: string): string | undefined {
        try { return JSON.parse(fs.readFileSync(path.join(dir, '.murayon', 'academy.json'), 'utf8')).project; } catch { return undefined; }
    }

    async projectStart(id: string, lang: string): Promise<ProjectInfo> {
        const p = this.content.catalog().projects.find(x => x.id === id);
        if (!p) { throw new Error(`Unknown project '${id}'`); }
        const dir = scaffold(WORK_DIR, p, lang);
        await this.db.update(s => { s.projects[id] ??= { id, dir, milestone: 0 }; });
        return { id, dir, repo: this.db.get().projects[id]?.repo };
    }

    async projectCheck(id: string): Promise<ProjectInfo> {
        const st = this.db.get().projects[id];
        if (!st) { throw new Error('Start the project first.'); }
        const checks = await review(st.dir);
        const ok = checks.every(c => c.ok);
        await this.db.update(s => {
            s.attempts.push({ lesson: `project:${id}`, ev: 'project', at: Date.now(), passed: ok, hint: 0, score: Math.round(checks.filter(c => c.ok).length * 100 / checks.length) });
        });
        return { id, dir: st.dir, checks, repo: st.repo };
    }

    async openFolder(dir: string): Promise<void> {
        const cmd = process.platform === 'win32' ? 'explorer' : process.platform === 'darwin' ? 'open' : 'xdg-open';
        spawn(cmd, [dir], { detached: true, stdio: 'ignore' }).unref();
    }

    async aiSet(s: AiSettings, key?: string): Promise<void> {
        await this.cfg.update(c => { c.ai = s; });
        if (key !== undefined) {
            if (key) { await this.secrets.set(`ai.${s.provider}`, key); } else { await this.secrets.del(`ai.${s.provider}`); }
        }
    }

    async aiStatus(): Promise<{ s: AiSettings; hasKey: boolean }> {
        const s = this.cfg.get().ai;
        return { s, hasKey: !!(await this.secrets.get(`ai.${s.provider}`)) };
    }

    async chat(mode: TutorMode, msgs: ChatMsg[], context: string): Promise<{ ok: boolean; text: string }> {
        const s = this.cfg.get().ai;
        return chat(s, await this.secrets.get(`ai.${s.provider}`), mode, msgs, context);
    }

    checkContent(): Promise<ContentUpdate> { return this.content.check(); }
    installContent(): Promise<ContentUpdate> { return this.content.install(); }
}

import { inject, injectable } from '@theia/core/shared/inversify';
import { Emitter } from '@theia/core/lib/common/event';
import { Catalog, Course, Ex, Lesson } from '../common/content.js';
import { Store, competencyScores, emptyStore } from '../common/progress.js';
import { revive, isDue } from '../common/review.js';
import { AcademyService, Toolchain } from '../common/run-protocol.js';
import { LANG_TOOLS } from '../common/langs.js';

export type View =
    | { v: 'overview' } | { v: 'courses'; track?: string } | { v: 'course'; id: string } | { v: 'review' }
    | { v: 'debug' } | { v: 'challenges' } | { v: 'interview' } | { v: 'projects' } | { v: 'project'; id: string }
    | { v: 'certs' } | { v: 'portfolio' } | { v: 'career' } | { v: 'skills' } | { v: 'tools' } | { v: 'settings' }
    | { v: 'specializations' };

/** Client-side cache of catalog, progress and toolchains, shared by every Academy widget. */
@injectable()
export class AcademyState {
    @inject(AcademyService) readonly svc!: AcademyService;

    cat: Catalog = { courses: [], lessons: {}, projects: [], version: '0' };
    store: Store = emptyStore();
    tools: Toolchain[] = [];
    view: View = { v: 'overview' };
    ready = false;
    error?: string;

    private changed = new Emitter<void>();
    readonly onChange = this.changed.event;
    private navEmitter = new Emitter<View>();
    readonly onNavigate = this.navEmitter.event;

    async load(): Promise<void> {
        try {
            const [cat, store, tools] = await Promise.all([this.svc.catalog(), this.svc.store(), this.svc.toolchains()]);
            Object.assign(this, { cat, store, tools, ready: true, error: undefined });
        } catch (e) {
            this.error = (e as Error).message;
        }
        this.changed.fire();
    }

    async refreshStore(): Promise<void> {
        this.store = await this.svc.store();
        this.changed.fire();
    }

    async refreshTools(): Promise<void> {
        this.tools = await this.svc.toolchains(true);
        this.changed.fire();
    }

    go(v: View): void {
        this.view = v;
        this.navEmitter.fire(v);
        this.changed.fire();
    }

    course(id: string): Course | undefined { return this.cat.courses.find(c => c.id === id); }
    lesson(id: string): Lesson | undefined { return this.cat.lessons[id]; }

    exercise(id: string): { ex: Ex; lesson: Lesson } | undefined {
        for (const l of Object.values(this.cat.lessons)) {
            const ex = l.exercises.find(e => e.id === id);
            if (ex) { return { ex, lesson: l }; }
        }
        return undefined;
    }

    /** Missing tools for a course's main language (empty = ready). */
    missingFor(c: Course): string[] {
        if (!c.lang) { return []; }
        return LANG_TOOLS[c.lang].filter(t => !this.tools.find(x => x.id === t)?.found);
    }

    scores(): Record<string, number> { return competencyScores(this.cat, this.store); }

    /** Review cards whose lesson is complete and that are due now (unseen cards count as due). */
    dueCards(): { id: string; lesson: Lesson; front: string; back: string; code?: string }[] {
        const passed = new Set(this.store.attempts.filter(a => a.passed && a.ex).map(a => a.ex!));
        const out: { id: string; lesson: Lesson; front: string; back: string; code?: string }[] = [];
        for (const l of Object.values(this.cat.lessons)) {
            if (!l.cards?.length || !l.exercises.every(e => passed.has(e.id))) { continue; }
            for (const c of l.cards) {
                const raw = this.store.cards[c.id];
                if (!raw || isDue(revive(raw))) { out.push({ ...c, lesson: l }); }
            }
        }
        return out;
    }

    /** Most recently opened course, for the pinned card and Resume. */
    recentCourse(): Course | undefined {
        const seen = Object.entries(this.store.seen).sort((a, b) => b[1] - a[1]);
        for (const [lid] of seen) {
            const l = this.cat.lessons[lid];
            if (l) { return this.course(l.course); }
        }
        return this.cat.courses.find(c => c.id === 'foundations') ?? this.cat.courses[0];
    }
}

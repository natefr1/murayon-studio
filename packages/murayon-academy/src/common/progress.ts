import { Catalog, Course, Lesson, authored } from './content.js';

/** Evidence kinds and their weights in a competency's mastery score (curriculum doc §16). */
export const WEIGHTS = { exercise: 25, exam: 20, project: 25, debug: 15, retention: 10, explain: 5 } as const;
export type Evidence = keyof typeof WEIGHTS;

export interface Attempt {
    lesson: string;
    ex?: string;
    ev: Evidence;
    at: number;          // ms epoch
    passed: boolean;
    hint: number;        // highest hint level opened, 0–6
    solution?: boolean;  // full solution revealed
    score?: number;      // 0–100 for graded work (exams, projects); default passed ? 100 : 0
}

/** Hint 5+ (partial implementation) or a revealed solution means the work was not independent. */
export function assisted(a: Attempt): boolean {
    return !!a.solution || a.hint >= 5;
}

export interface Store {
    v: 1;
    attempts: Attempt[];
    cards: Record<string, unknown>;   // serialized FSRS cards (review.ts)
    quiz: Record<string, number[]>;   // lesson id → chosen answers
    seen: Record<string, number>;     // lesson id → last opened
    projects: Record<string, ProjectState>;
}

export interface ProjectState {
    id: string;
    dir: string;
    milestone: number;
    repo?: string;          // owner/name once published
    released?: string[];    // tags
}

export const emptyStore = (): Store => ({ v: 1, attempts: [], cards: {}, quiz: {}, seen: {}, projects: {} });

/** Exercise ids passed at least once (assisted or not): drives completion bars, like a syllabus checkmark. */
export function passedSet(s: Pick<Store, 'attempts'>): Set<string> {
    return new Set(s.attempts.filter(a => a.passed && a.ex).map(a => a.ex!));
}

export function lessonDone(l: Lesson, passed: Set<string>): boolean {
    return l.exercises.every(e => passed.has(e.id));
}

export interface Pct { done: number; total: number; pct: number; }
const pct = (done: number, total: number): Pct => ({ done, total, pct: total ? Math.round(done * 100 / total) : 0 });

/** Completion over authored lessons only; attempts for lessons no longer in the catalog are ignored, never deleted. */
export function courseProgress(c: Course, cat: Pick<Catalog, 'lessons'>, s: Pick<Store, 'attempts'>): Pct {
    const passed = passedSet(s);
    const ls = authored(c, cat);
    return pct(ls.filter(l => lessonDone(l, passed)).length, ls.length);
}

export function moduleProgress(lessonIds: string[], cat: Pick<Catalog, 'lessons'>, s: Pick<Store, 'attempts'>): Pct {
    const passed = passedSet(s);
    const ls = lessonIds.map(id => cat.lessons[id]).filter(Boolean);
    return pct(ls.filter(l => lessonDone(l, passed)).length, ls.length);
}

/**
 * Mastery 0–100 for one competency. Each evidence kind contributes its weight × the
 * unassisted success rate of its attempts; kinds with no evidence contribute 0, so
 * mastery only reaches 100 once every kind of evidence exists.
 */
export function mastery(attempts: Attempt[]): number {
    let total = 0;
    for (const ev of Object.keys(WEIGHTS) as Evidence[]) {
        const xs = attempts.filter(a => a.ev === ev && !assisted(a));
        if (!xs.length) { continue; }
        // Latest attempt per exercise/lesson counts, so a later success replaces an early failure.
        const last = new Map<string, Attempt>();
        for (const a of [...xs].sort((p, q) => p.at - q.at)) { last.set(a.ex ?? a.lesson, a); }
        const vals = [...last.values()].map(a => a.score ?? (a.passed ? 100 : 0));
        total += WEIGHTS[ev] * (vals.reduce((p, q) => p + q, 0) / vals.length) / 100;
    }
    return Math.round(total);
}

/** Mastery per competency across the catalog. */
export function competencyScores(cat: Pick<Catalog, 'lessons'>, s: Pick<Store, 'attempts'>): Record<string, number> {
    const by: Record<string, Attempt[]> = {};
    for (const a of s.attempts) {
        const l = cat.lessons[a.lesson];
        if (!l) { continue; }
        for (const c of l.comp) { (by[c] ??= []).push(a); }
    }
    return Object.fromEntries(Object.entries(by).map(([k, v]) => [k, mastery(v)]));
}

/** Independent share of all passed exercise attempts (shown on the dashboard). */
export function independence(s: Pick<Store, 'attempts'>): number {
    const p = s.attempts.filter(a => a.passed && a.ex);
    return p.length ? Math.round(p.filter(a => !assisted(a)).length * 100 / p.length) : 0;
}

/** Academy level 0–8 (curriculum doc §1). Derived from unassisted lesson completion and course coverage. */
export function levelOf(cat: Pick<Catalog, 'lessons' | 'courses'>, s: Pick<Store, 'attempts'>): number {
    const indep = new Set(s.attempts.filter(a => a.passed && a.ex && !assisted(a)).map(a => a.ex!));
    const lessonsMastered = Object.values(cat.lessons).filter(l => l.exercises.every(e => indep.has(e.id))).length;
    const projects = s.attempts.filter(a => a.ev === 'project' && a.passed && !assisted(a)).length;
    const exams = s.attempts.filter(a => a.ev === 'exam' && a.passed).length;
    const steps: [number, boolean][] = [
        [1, lessonsMastered >= 5],
        [2, lessonsMastered >= 25],
        [3, lessonsMastered >= 60 && projects >= 1],
        [4, lessonsMastered >= 120 && projects >= 3],
        [5, lessonsMastered >= 200 && projects >= 6 && exams >= 1],
        [6, lessonsMastered >= 320 && projects >= 8 && exams >= 3],
        [7, lessonsMastered >= 450 && projects >= 10 && exams >= 5],
        [8, lessonsMastered >= 600 && projects >= 12 && exams >= 8]
    ];
    let lvl = 0;
    for (const [n, ok] of steps) { if (ok) { lvl = n; } else { break; } }
    return lvl;
}

export const LEVEL_NAMES = [
    'Absolute Beginner', 'Foundation', 'Junior Programmer', 'Intermediate Programmer', 'Advanced Programmer',
    'Software Engineer', 'Advanced Engineer', 'Specialist', 'Distinguished Learner'
];

/** The lesson to resume: first unfinished lesson of the most recently opened course. */
export function resume(c: Course, cat: Pick<Catalog, 'lessons'>, s: Pick<Store, 'attempts'>): Lesson | undefined {
    const passed = passedSet(s);
    return authored(c, cat).find(l => !lessonDone(l, passed));
}

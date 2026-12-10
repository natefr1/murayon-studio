/**
 * Course package format. One folder per course in academy-content/:
 *   <course>/course.json            Course
 *   <course>/lessons/<id>.json      Lesson (exercises inline, hidden tests included)
 * Ids are stable forever: progress keys on them, so content updates never wipe progress.
 */

export type LangId =
    | 'python' | 'cpp' | 'c' | 'java' | 'javascript' | 'typescript' | 'rust' | 'swift'
    | 'lua' | 'bash' | 'svl' | 'sql' | 'html' | 'css';

export type Diff = 'beginner' | 'intermediate' | 'advanced' | 'expert';
export type Track = 'foundations' | 'language' | 'cs' | 'engineering' | 'debugging' | 'interview';

export interface Course {
    id: string;              // 'python'
    code: string;            // 'MA-PY100–500'
    title: string;           // 'Python — Professional Python Engineering'
    short: string;           // 'Python'
    track: Track;
    lang?: LangId;           // primary language (exercises may override)
    hours: number;
    summary: string;
    requires?: string[];     // course ids
    modules: Mod[];
    capstone?: string;       // graduation requirement
    projects?: string[];     // course engineering projects (titles)
    labs?: string[];         // required debugging laboratories
    note?: string;           // platform notes (e.g. Swift on Windows)
    version: number;         // bump on any content change
}

export interface Mod {
    id: string;              // 'py-m01'
    title: string;
    summary: string;
    lessons: string[];       // lesson ids, in order; empty = not authored yet
}

export interface Lesson {
    id: string;              // 'py-m01-l01'
    course: string;
    module: string;
    title: string;
    minutes: number;
    diff: Diff;
    comp: string[];          // competency ids (see competencies.ts)
    concept: string;         // markdown, ≤ 200 words
    demo?: Demo;
    walk?: WalkLine[];
    quiz?: Quiz[];
    exercises: Ex[];
    realWorld?: string;      // markdown
    cards?: Card[];          // spaced-review cards
    needs?: 'interpreter' | 'native' | 'both' | 'mac';   // SVL backend / Apple-only labs
    draft?: boolean;         // not verified yet: never shown to students
}

export interface Demo {
    lang: LangId;
    file: string;            // file name, e.g. 'demo.py'
    code: string;
    note?: string;
}

export interface WalkLine { code: string; note: string; }

export interface Quiz {
    q: string;               // markdown
    code?: string;
    options: string[];
    answer: number;
    why: string;
}

export type ExKind = 'guided' | 'independent' | 'debug' | 'mastery';

/**
 * Hidden test contract (every language): the harness prints one line per check,
 *   @@PASS <name>
 *   @@FAIL <name> :: <message>
 * 'io' tests instead feed stdin and compare trimmed stdout.
 * 'sql' tests run `schema` then the student's query and compare rows.
 */
export type TestSpec =
    | { kind: 'harness'; file: string; code: string; extra?: Record<string, string> }
    | { kind: 'io'; cases: { name: string; stdin: string; stdout: string }[] }
    | { kind: 'sql'; schema: string; expect: (string | number | null)[][]; ordered?: boolean };

export interface Ex {
    id: string;              // 'py-m01-l01-e1'
    kind: ExKind;
    title: string;
    prompt: string;          // markdown
    lang: LangId;
    main: string;            // file the student edits first
    files: Record<string, string>;    // starter files
    solution: Record<string, string>; // reference solution (overrides starter files)
    test: TestSpec;
    hints: string[];         // ladder levels 1..n (n ≤ 6), last = full explanation
    timeoutMs?: number;
}

export interface Card { id: string; front: string; back: string; code?: string; }

/** Engineering project brief (curriculum doc §12): a spec, not a tutorial. */
export interface Project {
    id: string;              // 'prj-task-engine'
    title: string;
    tier: 1 | 2 | 3 | 4 | 5 | 6;
    langs: LangId[];         // allowed languages (student picks)
    hours: string;           // '80–120'
    area: string;            // 'Distributed systems'
    objective: string;       // markdown
    milestones: string[];
    acceptance: string[];
    stretch?: string[];
    requires?: string[];     // course ids recommended first
    flagship?: boolean;
    original?: boolean;      // student defines the problem
}

export interface Catalog {
    courses: Course[];
    projects: Project[];
    /** lesson id → lesson, only lessons that are published (not draft) */
    lessons: Record<string, Lesson>;
    version: string;         // content bundle version
}

/** Lessons that a course lists and that exist (authored) in the catalog. */
export function authored(c: Course, cat: Pick<Catalog, 'lessons'>): Lesson[] {
    return c.modules.flatMap(m => m.lessons).map(id => cat.lessons[id]).filter((l): l is Lesson => !!l);
}

export function wordCount(md: string): number {
    return md.replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]*`/g, 'x').split(/\s+/).filter(Boolean).length;
}

export const CONCEPT_MAX_WORDS = 200;
export const MAX_HINTS = 6;

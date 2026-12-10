import { CONCEPT_MAX_WORDS, Course, Lesson, MAX_HINTS, wordCount } from './content.js';

export interface Issue { where: string; msg: string; }

/** Structural checks for one course package. CI also runs every solution (scripts/content-check.mjs). */
export function validateCourse(c: Course, lessons: Lesson[]): Issue[] {
    const out: Issue[] = [];
    const bad = (where: string, msg: string) => out.push({ where, msg });
    const byId = new Map(lessons.map(l => [l.id, l]));
    const seen = new Set<string>();

    if (!c.id || !c.title || !c.short) { bad(c.id || '?', 'course needs id, title and short'); }
    if (!c.modules?.length) { bad(c.id, 'course has no modules'); }
    for (const m of c.modules ?? []) {
        if (seen.has(m.id)) { bad(m.id, 'duplicate module id'); }
        seen.add(m.id);
        for (const id of m.lessons) {
            if (!byId.has(id)) { bad(m.id, `unknown lesson '${id}'`); }
            else if (byId.get(id)!.module !== m.id) { bad(id, `lesson.module '${byId.get(id)!.module}' ≠ '${m.id}'`); }
        }
    }
    for (const l of lessons) {
        if (l.course !== c.id) { bad(l.id, `lesson.course '${l.course}' ≠ '${c.id}'`); }
        if (seen.has(l.id)) { bad(l.id, 'duplicate id'); }
        seen.add(l.id);
        const n = wordCount(l.concept ?? '');
        if (!n) { bad(l.id, 'missing concept'); }
        if (n > CONCEPT_MAX_WORDS) { bad(l.id, `concept is ${n} words (max ${CONCEPT_MAX_WORDS})`); }
        if (!l.comp?.length) { bad(l.id, 'no competencies'); }
        for (const q of l.quiz ?? []) {
            if (q.answer < 0 || q.answer >= q.options.length) { bad(l.id, `quiz answer out of range: ${q.q.slice(0, 40)}`); }
        }
        if (!l.exercises?.length) { bad(l.id, 'no exercises'); }
        for (const e of l.exercises ?? []) {
            if (seen.has(e.id)) { bad(e.id, 'duplicate id'); }
            seen.add(e.id);
            if (!e.files?.[e.main]) { bad(e.id, `main file '${e.main}' missing from starter files`); }
            if (!e.solution || !Object.keys(e.solution).length) { bad(e.id, 'no reference solution'); }
            if (!e.test) { bad(e.id, 'no tests'); }
            else if (e.test.kind === 'io' && !e.test.cases.length) { bad(e.id, 'io test with no cases'); }
            if ((e.hints?.length ?? 0) > MAX_HINTS) { bad(e.id, `${e.hints.length} hints (max ${MAX_HINTS})`); }
        }
    }
    return out;
}

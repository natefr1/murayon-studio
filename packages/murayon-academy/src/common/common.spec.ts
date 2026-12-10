import { expect } from 'chai';
import { Course, Lesson } from './content.js';
import { validateCourse } from './validate.js';
import { Attempt, courseProgress, mastery } from './progress.js';
import { grade, newCard } from './review.js';
import { parseHarness, plan } from './langs.js';

const ex = { id: 'x-m1-l1-e1', kind: 'guided' as const, title: 't', prompt: 'p', lang: 'python' as const, main: 'ex.py',
    files: { 'ex.py': '' }, solution: { 'ex.py': 'x=1' }, test: { kind: 'io' as const, cases: [{ name: 'a', stdin: '', stdout: '' }] }, hints: [] };
const lesson = (id: string, concept = 'short concept'): Lesson => ({ id, course: 'x', module: 'x-m1', title: id, minutes: 10, diff: 'beginner',
    comp: ['logic'], concept, exercises: [{ ...ex, id: `${id}-e1` }] });
const course: Course = { id: 'x', code: 'X', title: 'X', short: 'X', track: 'language', hours: 1, summary: '', version: 1,
    modules: [{ id: 'x-m1', title: 'M', summary: '', lessons: ['x-m1-l1', 'x-m1-l2'] }] };

describe('academy common', () => {
    it('rejects a 201-word concept', () => {
        const issues = validateCourse(course, [lesson('x-m1-l1', Array(201).fill('w').join(' ')), lesson('x-m1-l2')]);
        expect(issues.map(i => i.msg)).to.include('concept is 201 words (max 200)');
    });
    it('flags an unknown lesson reference', () => {
        expect(validateCourse(course, [lesson('x-m1-l1')]).some(i => i.msg.includes("unknown lesson 'x-m1-l2'"))).to.equal(true);
    });
    it('ignores assisted attempts in mastery', () => {
        const a: Attempt = { lesson: 'l', ex: 'e', ev: 'exercise', at: 1, passed: true, hint: 6 };
        expect(mastery([a])).to.equal(0);
        expect(mastery([{ ...a, hint: 2 }])).to.equal(25);
    });
    it('keeps progress for removed lessons out of the bar without crashing', () => {
        const cat = { lessons: { 'x-m1-l1': lesson('x-m1-l1') } };
        const s = { attempts: [{ lesson: 'gone', ex: 'gone-e1', ev: 'exercise' as const, at: 1, passed: true, hint: 0 },
            { lesson: 'x-m1-l1', ex: 'x-m1-l1-e1', ev: 'exercise' as const, at: 2, passed: true, hint: 0 }] };
        expect(courseProgress(course, cat, s)).to.deep.equal({ done: 1, total: 1, pct: 100 });
    });
    it('schedules a reviewed card in the future', () => {
        const now = new Date('2026-12-10T00:00:00Z');
        expect(grade(newCard(now), 'good', now).due.getTime()).to.be.greaterThan(now.getTime());
    });
    it('parses harness lines', () => {
        expect(parseHarness('hi\n@@PASS a\n@@FAIL b :: want 2 got 3\n')).to.deep.equal([{ name: 'a', ok: true }, { name: 'b', ok: false, msg: 'want 2 got 3' }]);
    });
    it('names the compiled binary prog.exe on Windows for every compiled language', () => {
        for (const f of ['test.c', 'test.cpp', 'test.rs', 'main.swift']) {
            const steps = plan(f, [f], true);
            expect(steps[0].args, f).to.include('prog.exe');
            expect(steps[1].args, f).to.deep.equal(['prog.exe']);
        }
    });
    it('plans a C build with .exe on Windows', () => {
        expect(plan('test.c', ['test.c', 'ex.c'], true)[1].args).to.deep.equal(['prog.exe']);
    });
});

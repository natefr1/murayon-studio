import React from '@theia/core/shared/react';
import { Course, Lesson, authored } from '../../common/content.js';
import {
    LEVEL_NAMES, courseProgress, independence, lessonDone, levelOf, moduleProgress, passedSet, resume
} from '../../common/progress.js';
import { COMPETENCIES, ROLES, readiness } from '../../common/competencies.js';
import { LANG_NAMES } from '../../common/langs.js';
import type { Ctx } from '../hub-widget.js';
import { Bar, Btn, EX_KIND, Empty, Icon, Pill, Ring, Section, Stat } from '../ui.js';

const TRACK_LABEL: Record<string, string> = {
    foundations: 'Foundations', language: 'Languages', cs: 'Computer Science', engineering: 'Engineering', debugging: 'Debugging', interview: 'Interviews'
};

export const OverviewView = ({ s, nav }: Ctx) => {
    const lvl = levelOf(s.cat, s.store);
    const passed = passedSet(s.store);
    const mastered = Object.values(s.cat.lessons).filter(l => lessonDone(l, passed)).length;
    const projects = Object.keys(s.store.projects).length;
    const scores = s.scores();
    const rec = s.recentCourse();
    const next = rec && resume(rec, s.cat, s.store);
    const due = s.dueCards().length;
    const langCourses = s.cat.courses.filter(c => c.track === 'language');
    const weakest = Object.entries(COMPETENCIES).map(([k]) => [k, scores[k] ?? 0] as const)
        .filter(([k]) => Object.values(s.cat.lessons).some(l => l.comp.includes(k))).sort((a, b) => a[1] - b[1])[0];
    const weakLesson = weakest && Object.values(s.cat.lessons).find(l => l.comp.includes(weakest[0]) && !lessonDone(l, passed));
    const best = ROLES.map(r => ({ r, ...readiness(r, scores) })).sort((a, b) => b.pct - a.pct)[0];

    return <div className='acad-page'>
        <header className='acad-page-head'>
            <div>
                <div className='acad-eyebrow'>MURAYON ACADEMY</div>
                <h1>Your engineering journey</h1>
            </div>
        </header>
        <div className='acad-stats'>
            <Stat value={lvl} label={`Level · ${LEVEL_NAMES[lvl]}`} />
            <Stat value={mastered} label='Lessons completed' />
            <Stat value={`${independence(s.store)}%`} label='Solved without heavy hints' />
            <Stat value={projects} label='Projects started' />
            <Stat value={due} label='Reviews due' />
        </div>

        {rec && <Section title='Continue learning'>
            <PinnedCourse c={rec} {...{ s, nav }} />
        </Section>}

        <div className='acad-cols'>
            <Section title='Language progress'>
                <div className='acad-list'>
                    {langCourses.map(c => {
                        const p = courseProgress(c, s.cat, s.store);
                        return <button key={c.id} className='acad-row link' onClick={() => s.go({ v: 'course', id: c.id })}>
                            <span className='acad-row-name'>{c.short}</span><Bar pct={p.pct} label={`${p.pct}%`} small />
                        </button>;
                    })}
                </div>
            </Section>
            <div>
                <Section title='Recommended next'>
                    {weakLesson
                        ? <div className='acad-card'>
                            <div className='acad-card-title'>{weakLesson.title}</div>
                            <div className='acad-muted'>{s.course(weakLesson.course)?.short} · strengthens {COMPETENCIES[weakest![0]]} ({weakest![1]}% mastery)</div>
                            <div className='acad-card-actions'><Btn onClick={() => nav.openLesson(weakLesson.id)}>Start lesson</Btn></div>
                        </div>
                        : next ? <div className='acad-card'><div className='acad-card-title'>{next.title}</div>
                            <div className='acad-card-actions'><Btn onClick={() => nav.openLesson(next.id)}>Resume</Btn></div></div>
                            : <Empty>Everything available is complete. New lessons arrive in content updates.</Empty>}
                </Section>
                <Section title='Closest role'>
                    {best && <div className='acad-card'>
                        <div className='acad-card-title'>{best.r.title}</div>
                        <Bar pct={best.pct} label={`${best.pct}%`} />
                        <div className='acad-muted'>Rubric coverage, not a hiring prediction. Weakest: {best.weakest.map(w => COMPETENCIES[w]).join(', ')}.</div>
                    </div>}
                </Section>
                {due > 0 && <Section title='Review'>
                    <div className='acad-card'><div className='acad-card-title'>{due} concepts due for review</div>
                        <div className='acad-card-actions'><Btn onClick={() => s.go({ v: 'review' })}>Start review</Btn></div></div>
                </Section>}
            </div>
        </div>
    </div>;
};

/** The pinned course card: progress, the current module's items, Resume. */
const PinnedCourse = ({ c, s, nav }: Ctx & { c: Course }) => {
    const p = courseProgress(c, s.cat, s.store);
    const next = resume(c, s.cat, s.store);
    const mod = c.modules.find(m => m.id === next?.module) ?? c.modules.find(m => m.lessons.length);
    const passed = passedSet(s.store);
    return <div className='acad-pinned'>
        <div className='acad-pinned-head'>
            <div><div className='acad-eyebrow'><Icon name='pinned' /> COURSE</div><div className='acad-pinned-title'>{c.title}</div></div>
            <Bar pct={p.pct} label={`${p.pct}%`} />
        </div>
        {mod && <div className='acad-pinned-mod'>
            <div className='acad-pinned-mod-title'>{mod.title}</div>
            {mod.lessons.map(id => s.lesson(id)).filter(Boolean).map(l => <LessonRow key={l!.id} l={l!} passed={passed} onOpen={() => nav.openLesson(l!.id)} current={l!.id === next?.id} />)}
        </div>}
        <div className='acad-pinned-foot'>
            <Btn kind='ghost' onClick={() => s.go({ v: 'course', id: c.id })}>View syllabus</Btn>
            {next ? <Btn onClick={() => nav.openLesson(next.id)}>Resume learning</Btn> : <Pill kind='ok'>ALL AUTHORED LESSONS DONE</Pill>}
        </div>
    </div>;
};

const LessonRow = ({ l, passed, onOpen, current }: { l: Lesson; passed: Set<string>; onOpen: () => void; current?: boolean }) => {
    const done = lessonDone(l, passed);
    const n = l.exercises.filter(e => passed.has(e.id)).length;
    return <button className={`acad-lesson-row ${current ? 'current' : ''}`} onClick={onOpen}>
        <span className={`acad-check ${done ? 'done' : n ? 'part' : ''}`}>{done ? <Icon name='check' /> : null}</span>
        <span className='acad-lesson-kind'>Lesson</span>
        <span className='acad-lesson-title'>{l.title}</span>
        <span className='acad-lesson-meta'>
            {l.quiz?.length ? <span title='Knowledge check'><Icon name='checklist' /> {l.quiz.length}</span> : null}
            {l.exercises.map(e => <span key={e.id} className={passed.has(e.id) ? 'ok' : ''} title={EX_KIND[e.kind].label}><Icon name={EX_KIND[e.kind].icon} /></span>)}
            <span>{l.minutes} min</span>
            {l.needs === 'mac' && <Pill kind='warn'>MAC</Pill>}
        </span>
    </button>;
};

export const CoursesView = ({ s, track }: Ctx & { track?: string }) => {
    const list = s.cat.courses.filter(c => (track ? c.track === track : c.track !== 'cs'));
    const groups = [...new Set(list.map(c => c.track))];
    return <div className='acad-page'>
        <header className='acad-page-head'><div>
            <div className='acad-eyebrow'>{track === 'cs' ? 'SHARED, LANGUAGE-INDEPENDENT' : 'MK1 CATALOG'}</div>
            <h1>{track === 'cs' ? 'Computer Science' : 'Courses'}</h1>
        </div></header>
        {groups.map(g => <Section key={g} title={TRACK_LABEL[g] ?? g}>
            <div className='acad-grid'>
                {list.filter(c => c.track === g).map(c => {
                    const p = courseProgress(c, s.cat, s.store);
                    const miss = s.missingFor(c);
                    const ls = authored(c, s.cat).length;
                    return <button key={c.id} className='acad-course-card' onClick={() => s.go({ v: 'course', id: c.id })}>
                        <div className='acad-course-code'>{c.lang ? LANG_NAMES[c.lang].toUpperCase() : c.code}</div>
                        <div className='acad-course-title'>{c.short}</div>
                        <div className='acad-muted acad-clamp'>{c.summary}</div>
                        <div className='acad-course-foot'>
                            <span className='acad-muted'>{c.hours} h · {c.modules.length} modules · {ls} lessons live</span>
                            {miss.length ? <Pill kind='warn'>SETUP NEEDED</Pill> : null}
                        </div>
                        <Bar pct={p.pct} label={`${p.pct}%`} small />
                    </button>;
                })}
            </div>
        </Section>)}
    </div>;
};

export const CourseView = ({ s, nav, id }: Ctx & { id: string }) => {
    const c = s.course(id);
    if (!c) { return <Empty>Course not found.</Empty>; }
    const p = courseProgress(c, s.cat, s.store);
    const next = resume(c, s.cat, s.store);
    const passed = passedSet(s.store);
    const miss = s.missingFor(c);
    const ls = authored(c, s.cat);
    const nEx = ls.reduce((a, l) => a + l.exercises.length, 0);
    const nDbg = ls.reduce((a, l) => a + l.exercises.filter(e => e.kind === 'debug').length, 0);
    const [open, setOpen] = React.useState<string | undefined>(next?.module ?? c.modules[0]?.id);

    return <div className='acad-page'>
        <button className='acad-back' onClick={() => s.go({ v: 'courses', track: c.track === 'cs' ? 'cs' : undefined })}><Icon name='arrow-left' /> Courses</button>
        <div className='acad-course-head'>
            <div className='acad-course-main'>
                <div className='acad-eyebrow'>{c.code}</div>
                <h1>{c.title}</h1>
                <div className='acad-head-actions'>
                    {next ? <Btn onClick={() => nav.openLesson(next.id)}>{p.done ? 'Resume course' : 'Start course'}</Btn> : <Pill kind='ok'>ALL LIVE LESSONS DONE</Pill>}
                    <Btn kind='ghost' onClick={() => s.go({ v: 'review' })}>Start review session</Btn>
                </div>
                <p className='acad-lead'>{c.summary}</p>
                {c.note && <div className='acad-note'><Icon name='info' /> {c.note}</div>}
                {miss.length > 0 && <div className='acad-note warn'><Icon name='warning' /> Needs {miss.join(', ')} installed to run exercises. <a onClick={() => s.go({ v: 'tools' })}>Open Toolchains</a></div>}
                <h3>Course progress</h3>
                <Bar pct={p.pct} label={`${p.pct}%`} />
            </div>
            <aside className='acad-course-side'>
                <div className='acad-side-row'><Icon name='watch' /> {c.hours} hours</div>
                <div className='acad-side-row'><Icon name='list-tree' /> {c.modules.length} modules</div>
                <div className='acad-side-row'><Icon name='book' /> {ls.length} lessons live</div>
                <div className='acad-side-row'><Icon name='code' /> {nEx} exercises · {nDbg} debugging</div>
                <div className='acad-side-row'><Icon name='rocket' /> {c.projects?.length ?? 0} engineering projects</div>
                {c.requires?.length ? <div className='acad-side-row'><Icon name='link' /> Requires {c.requires.map(r => s.course(r)?.short ?? r).join(', ')}</div> : null}
            </aside>
        </div>

        <Section title='Syllabus'>
            <div className='acad-syllabus'>
                {c.modules.map((m, i) => {
                    const mp = moduleProgress(m.lessons, s.cat, s.store);
                    const live = m.lessons.filter(l => s.lesson(l)).length;
                    const isOpen = open === m.id;
                    return <div key={m.id} className={`acad-mod ${isOpen ? 'open' : ''}`}>
                        <button className='acad-mod-head' onClick={() => setOpen(isOpen ? undefined : m.id)}>
                            {live ? <Ring pct={mp.pct} /> : <span className='acad-ring-empty'>{i + 1}</span>}
                            <div className='acad-mod-text'>
                                <div className='acad-mod-title'>{i + 1}. {m.title}</div>
                                <div className='acad-muted'>{live ? `${live} lesson${live > 1 ? 's' : ''} · ${m.summary}` : m.summary}</div>
                            </div>
                            {!live && <Pill kind='planned'>CONTENT UPDATE</Pill>}
                            <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} />
                        </button>
                        {isOpen && <div className='acad-mod-body'>
                            {live ? m.lessons.map(id => s.lesson(id)).filter(Boolean).map(l =>
                                <LessonRow key={l!.id} l={l!} passed={passed} onOpen={() => nav.openLesson(l!.id)} current={l!.id === next?.id} />)
                                : <div className='acad-muted acad-pad'>This module's lessons are being written and verified. They arrive through a content update without reinstalling.</div>}
                        </div>}
                    </div>;
                })}
            </div>
        </Section>

        {(c.labs?.length || c.projects?.length || c.capstone) && <div className='acad-cols'>
            {c.labs?.length ? <Section title='Required debugging labs'><ul className='acad-bullets'>{c.labs.map(x => <li key={x}>{x}</li>)}</ul></Section> : null}
            {c.projects?.length ? <Section title='Engineering projects'><ul className='acad-bullets'>{c.projects.map(x => <li key={x}>{x}</li>)}</ul>
                <Btn kind='ghost' onClick={() => s.go({ v: 'projects' })}>Open Projects</Btn></Section> : null}
        </div>}
        {c.capstone && <Section title='Graduation requirement'><div className='acad-card'>{c.capstone}</div></Section>}
    </div>;
};

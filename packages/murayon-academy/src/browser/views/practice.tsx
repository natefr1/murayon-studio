import React from '@theia/core/shared/react';
import { Ex, Lesson } from '../../common/content.js';
import { passedSet } from '../../common/progress.js';
import { ROLES } from '../../common/competencies.js';
import { LANG_NAMES } from '../../common/langs.js';
import { ProjectInfo, PublishRes } from '../../common/run-protocol.js';
import type { Ctx } from '../hub-widget.js';
import { Btn, EX_KIND, Empty, Icon, Md, Pill, Section, Code } from '../ui.js';

const ExRow = ({ s, nav, ex, l }: Ctx & { ex: Ex; l: Lesson }) => {
    const passed = passedSet(s.store).has(ex.id);
    return <button className='acad-lesson-row' onClick={() => nav.openLesson(l.id, ex.id)}>
        <span className={`acad-check ${passed ? 'done' : ''}`}>{passed ? <Icon name='check' /> : null}</span>
        <span className='acad-lesson-kind'><Icon name={EX_KIND[ex.kind].icon} /> {EX_KIND[ex.kind].label}</span>
        <span className='acad-lesson-title'>{ex.title}</span>
        <span className='acad-lesson-meta'><span>{LANG_NAMES[ex.lang]}</span><span>{l.title}</span></span>
    </button>;
};

function byCourse(ctx: Ctx, pick: (e: Ex) => boolean, only?: string): React.ReactNode {
    const { s } = ctx;
    const rows = s.cat.courses.filter(c => !only || c.id === only).map(c => ({
        c, items: Object.values(s.cat.lessons).filter(l => l.course === c.id).flatMap(l => l.exercises.filter(pick).map(ex => ({ ex, l })))
    })).filter(g => g.items.length);
    if (!rows.length) { return <Empty>Nothing here yet. These arrive with lessons in content updates.</Empty>; }
    return rows.map(g => <Section key={g.c.id} title={g.c.short}>
        <div className='acad-list'>{g.items.map(({ ex, l }) => <ExRow key={ex.id} {...ctx} ex={ex} l={l} />)}</div>
    </Section>);
}

export const ReviewView = ({ s }: Ctx) => {
    const due = s.dueCards();
    const [i, setI] = React.useState(0);
    const [flip, setFlip] = React.useState(false);
    const card = due[i];
    const g = async (x: 'again' | 'hard' | 'good' | 'easy') => {
        await s.svc.gradeCard(card.id, x);
        setFlip(false);
        await s.refreshStore();
        setI(0);
    };
    return <div className='acad-page'>
        <header className='acad-page-head'><div><div className='acad-eyebrow'>SPACED REVIEW · FSRS</div><h1>Review</h1></div>
            <span className='acad-muted'>{due.length} due</span></header>
        {!card ? <Empty>Nothing due. Concepts from completed lessons come back on a schedule that adapts to how well you remember them.</Empty>
            : <div className='acad-flash'>
                <div className='acad-muted'>{s.course(card.lesson.course)?.short} · {card.lesson.title}</div>
                <div className='acad-flash-front'><Md src={card.front} />{card.code && <Code code={card.code} lang={card.lesson.exercises[0]?.lang} />}</div>
                {flip ? <>
                    <div className='acad-flash-back'><Md src={card.back} /></div>
                    <div className='acad-flash-grades'>
                        <Btn kind='danger' onClick={() => g('again')}>Again</Btn>
                        <Btn kind='secondary' onClick={() => g('hard')}>Hard</Btn>
                        <Btn onClick={() => g('good')}>Good</Btn>
                        <Btn kind='secondary' onClick={() => g('easy')}>Easy</Btn>
                    </div>
                </> : <Btn onClick={() => setFlip(true)}>Show answer</Btn>}
            </div>}
    </div>;
};

export const ChallengesView = (ctx: Ctx) => <div className='acad-page'>
    <header className='acad-page-head'><div><div className='acad-eyebrow'>PROBLEMS THAT DIFFER FROM THE EXAMPLES</div><h1>Challenges</h1></div></header>
    <p className='acad-lead'>Mastery challenges from every course. Graded on hidden tests, including larger inputs that catch slow solutions.</p>
    {byCourse(ctx, e => e.kind === 'mastery' || e.kind === 'independent')}
</div>;

const LADDER = [
    ['Syntax errors', 'Read and fix compiler or interpreter messages.'],
    ['Runtime errors', 'Trace exceptions, invalid operations and crashes.'],
    ['Logical errors', 'Find wrong results in programs that run.'],
    ['Memory and state', 'Leaks, invalid references, corrupted state.'],
    ['Concurrency', 'Races, deadlocks, timing-dependent failures.'],
    ['Systems integration', 'Networking, APIs, databases, dependencies.'],
    ['Production incidents', 'Logs, metrics and traces on whole repositories.']
];

export const DebugView = (ctx: Ctx) => <div className='acad-page'>
    <header className='acad-page-head'><div><div className='acad-eyebrow'>BROKEN PROGRAMS, NO ANSWERS GIVEN</div><h1>Debugging Lab</h1></div></header>
    <div className='acad-ladder'>{LADDER.map(([t, d], i) => <div key={t} className='acad-ladder-step'><span className='acad-ladder-n'>{i + 1}</span><div><b>{t}</b><div className='acad-muted'>{d}</div></div></div>)}</div>
    {ctx.s.course('debugging') && <div className='acad-card acad-link-card' onClick={() => ctx.s.go({ v: 'course', id: 'debugging' })}>
        <b>Debugging Academy course</b><div className='acad-muted'>Method, tools and the full ladder, with incident exams.</div></div>}
    {byCourse(ctx, e => e.kind === 'debug')}
</div>;

export const InterviewView = (ctx: Ctx) => {
    const { s, nav } = ctx;
    return <div className='acad-page'>
        <header className='acad-page-head'><div><div className='acad-eyebrow'>HIRING PROCESS SIMULATION</div><h1>Interview Academy</h1></div></header>
        {s.course('interview') && <div className='acad-card acad-link-card' onClick={() => s.go({ v: 'course', id: 'interview' })}>
            <b>Pattern-based interview course</b><div className='acad-muted'>Two pointers, sliding window, hashing, BFS/DFS, DP and more — each with timed challenges.</div></div>}
        <Section title='AI interviewer'>
            <p className='acad-muted'>Conversational interviews that push back, add requirements and write a review at the end. Uses the AI provider in Settings.</p>
            <div className='acad-grid'>
                {ROLES.map(r => <div key={r.id} className='acad-card'>
                    <b>{r.title}</b>
                    <div className='acad-card-actions'>
                        <Btn kind='secondary' onClick={() => nav.openTutor('interviewer', `Run a technical interview for a ${r.title} role. Start with a short coding or design question at intermediate difficulty.`)}>Technical</Btn>
                        <Btn kind='ghost' onClick={() => nav.openTutor('interviewer', `Run a system design interview for a ${r.title} role. Give me the problem and let me explain my architecture first.`)}>Design</Btn>
                        <Btn kind='ghost' onClick={() => nav.openTutor('interviewer', 'Run a behavioural interview for a junior software engineer. One question at a time, STAR format.')}>Behavioural</Btn>
                    </div>
                </div>)}
            </div>
        </Section>
        <Section title='Complete mock hiring loop' right={<Pill kind='planned'>PLANNED</Pill>}>
            <div className='acad-muted'>Six rounds (screening, fundamentals, timed coding, debugging + code review, design, portfolio defense) with a readiness report. Arrives with the interview content wave.</div>
        </Section>
        {byCourse(ctx, () => true, 'interview')}
    </div>;
};

const TIER = ['', 'I · Fundamental', 'II · Independent', 'III · Intermediate', 'IV · Advanced', 'V · Production', 'VI · Flagship'];

export const ProjectsView = ({ s }: Ctx) => {
    const tiers = [6, 5, 4, 3, 2, 1].filter(t => s.cat.projects.some(p => p.tier === t));
    return <div className='acad-page'>
        <header className='acad-page-head'><div><div className='acad-eyebrow'>ENGINEERING ASSIGNMENTS, NOT TUTORIALS</div><h1>Projects</h1></div></header>
        <p className='acad-lead'>Each project is a spec with milestones and acceptance criteria. You choose the architecture; the Academy reviews structure, tests and secrets, then publishes to your GitHub (private by default).</p>
        {!tiers.length && <Empty>No projects in this content version.</Empty>}
        {tiers.map(t => <Section key={t} title={`Tier ${TIER[t]}`}>
            <div className='acad-grid'>{s.cat.projects.filter(p => p.tier === t).map(p => {
                const st = s.store.projects[p.id];
                return <button key={p.id} className='acad-course-card' onClick={() => s.go({ v: 'project', id: p.id })}>
                    <div className='acad-course-code'>{p.area.toUpperCase()}</div>
                    <div className='acad-course-title'>{p.title}</div>
                    <div className='acad-muted acad-clamp'>{p.objective}</div>
                    <div className='acad-course-foot'>
                        <span className='acad-muted'>{p.langs.map(l => LANG_NAMES[l]).join(' · ')} · {p.hours} h</span>
                        {st?.repo ? <Pill kind='ok'>ON GITHUB</Pill> : st ? <Pill kind='partial'>IN PROGRESS</Pill> : p.flagship ? <Pill kind='info'>FLAGSHIP</Pill> : null}
                    </div>
                </button>;
            })}</div>
        </Section>)}
    </div>;
};

export const ProjectView = ({ s, nav, id }: Ctx & { id: string }) => {
    const p = s.cat.projects.find(x => x.id === id);
    const st = s.store.projects[id];
    const [lang, setLang] = React.useState<string>(p?.langs[0] ?? 'python');
    const [info, setInfo] = React.useState<ProjectInfo>();
    const [busy, setBusy] = React.useState('');
    const [repo, setRepo] = React.useState(id.replace(/^prj-/, ''));
    const [priv, setPriv] = React.useState(true);
    const [tag, setTag] = React.useState('v0.1.0');
    const [res, setRes] = React.useState<PublishRes>();
    if (!p) { return <Empty>Project not found.</Empty>; }
    const act = (label: string, f: () => Promise<void>) => async () => {
        setBusy(label); setRes(undefined);
        try { await f(); } catch (e) { nav.msg.error((e as Error).message); } finally { setBusy(''); await s.refreshStore(); }
    };
    const dir = info?.dir ?? st?.dir;
    return <div className='acad-page'>
        <button className='acad-back' onClick={() => s.go({ v: 'projects' })}><Icon name='arrow-left' /> Projects</button>
        <div className='acad-eyebrow'>TIER {TIER[p.tier]} · {p.area.toUpperCase()} · {p.hours} HOURS</div>
        <h1>{p.title}</h1>
        <Md src={p.objective} className='acad-lead' />
        <div className='acad-cols'>
            <Section title='Engineering milestones'><ol className='acad-steps'>{p.milestones.map(m => <li key={m}>{m}</li>)}</ol></Section>
            <Section title='Acceptance criteria'><ul className='acad-bullets'>{p.acceptance.map(a => <li key={a}>{a}</li>)}</ul>
                {p.stretch?.length ? <><h3>Stretch</h3><ul className='acad-bullets'>{p.stretch.map(a => <li key={a}>{a}</li>)}</ul></> : null}</Section>
        </div>
        <Section title='Workspace'>
            {!dir ? <div className='acad-inline'>
                <label>Language <select value={lang} onChange={e => setLang(e.target.value)}>{p.langs.map(l => <option key={l} value={l}>{LANG_NAMES[l]}</option>)}</select></label>
                <Btn disabled={!!busy} onClick={act('start', async () => { setInfo(await s.svc.projectStart(id, lang)); })}>Create project folder</Btn>
            </div> : <div className='acad-inline'>
                <code className='acad-path'>{dir}</code>
                <Btn kind='secondary' onClick={() => nav.openFolder(dir)}>Open in editor</Btn>
                <Btn kind='ghost' onClick={() => s.svc.openFolder(dir)}>Show in Explorer</Btn>
                <Btn disabled={!!busy} onClick={act('check', async () => { setInfo(await s.svc.projectCheck(id)); })}>{busy === 'check' ? 'Reviewing…' : 'Run automated review'}</Btn>
            </div>}
            {info?.checks && <div className='acad-checks'>{info.checks.map(c => <div key={c.name} className={`acad-check-row ${c.ok ? 'ok' : 'bad'}`}>
                <Icon name={c.ok ? 'pass-filled' : 'error'} /><span>{c.name}</span>{!c.ok && c.detail && <pre>{c.detail}</pre>}</div>)}</div>}
        </Section>
        {dir && <Section title='GitHub'>
            <div className='acad-inline'>
                <label>Repository <input value={repo} onChange={e => setRepo(e.target.value)} /></label>
                <label className='acad-checkbox'><input type='checkbox' checked={priv} onChange={e => setPriv(e.target.checked)} /> Private</label>
                <Btn disabled={!!busy} onClick={act('pub', async () => { setRes(await s.svc.publish(dir, repo, `${p.title}: milestone update`, priv)); })}>{busy === 'pub' ? 'Publishing…' : st?.repo ? 'Push changes' : 'Publish to GitHub'}</Btn>
            </div>
            {st?.repo && <div className='acad-inline'>
                <label>Release tag <input value={tag} onChange={e => setTag(e.target.value)} /></label>
                <Btn kind='secondary' disabled={!!busy || info?.checks?.some(c => !c.ok) !== false} title='Passes the automated review first'
                    onClick={act('rel', async () => { setRes(await s.svc.release(dir, repo, tag, `${p.title} ${tag}`)); })}>Create release</Btn>
                {st.released?.length ? <span className='acad-muted'>Released: {st.released.join(', ')}</span> : null}
            </div>}
            {res && (res.ok ? <div className='acad-note'><Icon name='pass-filled' /> Done. <a onClick={() => nav.external(res.url!)}>{res.url}</a></div>
                : <div className='acad-note warn'><Icon name='error' /> {res.error}</div>)}
        </Section>}
    </div>;
};

import { COMPETENCIES, ROLES, readiness } from '../../common/competencies.js';
import { WEIGHTS, independence } from '../../common/progress.js';
import type { Ctx } from '../hub-widget.js';
import { Bar, Btn, Empty, Icon, Pill, Section } from '../ui.js';

const SPECS = [
    ['Artificial Intelligence', 250], ['Systems Engineering', 250], ['Game Engine Development', 250], ['Cybersecurity Engineering', 200],
    ['Cloud Engineering', 180], ['Mobile Engineering', 180], ['Compiler Engineering', 200], ['Robotics Engineering', 250],
    ['Financial Engineering', 200], ['Database Engineering', 200], ['Scientific Computing', 200], ['Graphics Engineering', 220],
    ['Full-Stack Engineering', 180], ['AI Evaluation Engineering', 150]
] as const;

export const SpecsView = (_: Ctx) => <div className='acad-page'>
    <header className='acad-page-head'><div><div className='acad-eyebrow'>BEYOND MK1</div><h1>Specializations</h1></div><Pill kind='planned'>PLANNED</Pill></header>
    <p className='acad-lead'>Advanced tracks open after the MK1 courses. Each will ship as a course package; nothing here is clickable until it exists.</p>
    <div className='acad-grid'>{SPECS.map(([n, h]) => <div key={n} className='acad-card dim'><b>{n}</b><div className='acad-muted'>{h} hours · planned</div></div>)}</div>
</div>;

export const CertsView = (_: Ctx) => <div className='acad-page'>
    <header className='acad-page-head'><div><div className='acad-eyebrow'>MURAYON-ISSUED · NOT ACCREDITED</div><h1>Certifications</h1></div><Pill kind='planned'>PLANNED</Pill></header>
    <p className='acad-lead'>Examinations open once a course's content is complete enough to examine. Completing lessons never grants a certificate by itself.</p>
    <div className='acad-cols'>
        <Section title='Levels'>
            <div className='acad-list'>
                <div className='acad-row'><b>Associate</b><span className='acad-muted'>80% · foundational and intermediate</span></div>
                <div className='acad-row'><b>Professional</b><span className='acad-muted'>85% · independent application development</span></div>
                <div className='acad-row'><b>Advanced</b><span className='acad-muted'>90% · complex engineering</span></div>
            </div>
        </Section>
        <Section title='Exam weighting'>
            <div className='acad-list'>
                {[['Programming fundamentals', 10], ['Independent coding', 25], ['Debugging', 20], ['Data structures and algorithms', 15], ['Architecture and design', 10], ['Testing and security', 10], ['Technical explanation', 10]]
                    .map(([n, w]) => <div key={n} className='acad-row'><span className='acad-row-name'>{n}</span><Bar pct={Number(w) * 4} label={`${w}%`} small /></div>)}
            </div>
            <div className='acad-muted'>Professional level also needs minimum scores in critical categories and no unresolved correctness or security failures.</div>
        </Section>
    </div>
</div>;

export const PortfolioView = ({ s, nav }: Ctx) => {
    const ps = Object.values(s.store.projects);
    const pub = ps.filter(p => p.repo);
    const goals: [string, number, number][] = [
        ['Substantial completed projects', pub.length, 6],
        ['Flagship projects', pub.filter(p => s.cat.projects.find(x => x.id === p.id)?.flagship).length, 2],
        ['Original, self-designed project', pub.filter(p => s.cat.projects.find(x => x.id === p.id)?.original).length, 1],
        ['Released versions', pub.filter(p => p.released?.length).length, 3]
    ];
    return <div className='acad-page'>
        <header className='acad-page-head'><div><div className='acad-eyebrow'>SIX EXCEPTIONAL REPOS BEAT A HUNDRED TUTORIALS</div><h1>Portfolio</h1></div></header>
        <Section title='Graduation targets'>
            <div className='acad-list'>{goals.map(([n, have, want]) => <div key={n} className='acad-row'><span className='acad-row-name'>{n}</span><Bar pct={Math.min(100, have * 100 / want)} label={`${have} / ${want}`} small /></div>)}</div>
        </Section>
        <Section title='Projects'>
            {!ps.length ? <Empty>No projects yet. Start one from Projects.</Empty>
                : <div className='acad-list'>{ps.map(p => {
                    const brief = s.cat.projects.find(x => x.id === p.id);
                    return <div key={p.id} className='acad-row'>
                        <span className='acad-row-name'><b>{brief?.title ?? p.id}</b></span>
                        {p.repo ? <Pill kind='ok'>GITHUB</Pill> : <Pill kind='partial'>LOCAL</Pill>}
                        {p.released?.length ? <span className='acad-muted'>{p.released.at(-1)}</span> : null}
                        <Btn kind='ghost' onClick={() => s.go({ v: 'project', id: p.id })}>Open</Btn>
                        {p.repo && <Btn kind='ghost' onClick={() => s.svc.ghStatus().then(g => g.login && nav.external(`https://github.com/${g.login}/${p.repo}`))}><Icon name='link-external' /></Btn>}
                    </div>;
                })}</div>}
        </Section>
    </div>;
};

export const CareerView = ({ s }: Ctx) => {
    const sc = s.scores();
    const rows = ROLES.map(r => ({ r, ...readiness(r, sc) })).sort((a, b) => b.pct - a.pct);
    return <div className='acad-page'>
        <header className='acad-page-head'><div><div className='acad-eyebrow'>RUBRIC COVERAGE — NOT A HIRING PREDICTION</div><h1>Career Readiness</h1></div></header>
        <div className='acad-list'>{rows.map(({ r, pct, weakest }) => <div key={r.id} className='acad-row tall'>
            <div className='acad-row-name'><b>{r.title}</b><div className='acad-muted'>Weakest: {weakest.map(w => COMPETENCIES[w]).join(', ')}</div></div>
            <Bar pct={pct} label={`${pct}%`} />
        </div>)}</div>
    </div>;
};

export const SkillsView = ({ s }: Ctx) => {
    const sc = s.scores();
    const used = Object.keys(COMPETENCIES).filter(k => Object.values(s.cat.lessons).some(l => l.comp.includes(k)));
    return <div className='acad-page'>
        <header className='acad-page-head'><div><div className='acad-eyebrow'>EVIDENCE-BASED MASTERY</div><h1>Skill Analytics</h1></div>
            <span className='acad-muted'>{independence(s.store)}% of passes were independent</span></header>
        <p className='acad-muted'>Mastery weights: {Object.entries(WEIGHTS).map(([k, v]) => `${k} ${v}%`).join(' · ')}. Work done with hint 5+ or a revealed solution counts toward completion but not mastery.</p>
        <div className='acad-list'>{used.sort((a, b) => (sc[b] ?? 0) - (sc[a] ?? 0)).map(k => <div key={k} className='acad-row'>
            <span className='acad-row-name'>{COMPETENCIES[k]}</span><Bar pct={sc[k] ?? 0} label={`${sc[k] ?? 0}`} small /></div>)}</div>
    </div>;
};

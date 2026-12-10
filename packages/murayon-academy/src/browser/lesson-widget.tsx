import React from '@theia/core/shared/react';
import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { codicon } from '@theia/core/lib/browser/widgets/widget';
import { ConfirmDialog } from '@theia/core/lib/browser/dialogs';
import { CommonCommands } from '@theia/core/lib/browser/common-commands';
import { CommandService } from '@theia/core/lib/common/command';
import { FileUri } from '@theia/core/lib/common/file-uri';
import { EditorManager } from '@theia/editor/lib/browser/editor-manager';
import { FileService } from '@theia/filesystem/lib/browser/file-service';
import { Ex, Lesson } from '../common/content.js';
import { lessonDone, passedSet } from '../common/progress.js';
import { LANG_NAMES } from '../common/langs.js';
import { RunRes } from '../common/run-protocol.js';
import { AcademyState } from './state.js';
import { AcademyNav, LESSON_ID } from './nav.js';
import { Btn, Code, EX_KIND, Icon, Md, Pill } from './ui.js';

interface ExUi { dir?: string; hint: number; solution: boolean; res?: RunRes; running?: boolean; }

/**
 * The lesson player, docked left of the editor: concept → demo → walkthrough → knowledge
 * check → exercises (guided, independent, debugging, mastery) → real world → review cards.
 */
@injectable()
export class LessonWidget extends ReactWidget {
    @inject(AcademyState) protected s!: AcademyState;
    @inject(AcademyNav) protected nav!: AcademyNav;
    @inject(EditorManager) protected editors!: EditorManager;
    @inject(CommandService) protected cmds!: CommandService;
    @inject(FileService) protected files!: FileService;

    private lessonId?: string;
    private active?: string;
    private ex: Record<string, ExUi> = {};
    private quiz: Record<number, number> = {};
    private demo?: RunRes;
    private demoRunning = false;

    @postConstruct()
    protected init(): void {
        this.id = LESSON_ID;
        this.title.label = 'Lesson';
        this.title.caption = 'Current lesson';
        this.title.iconClass = codicon('book');
        this.title.closable = true;
        this.addClass('acad');
        this.addClass('acad-lesson-panel');
        this.toDispose.push(this.s.onChange(() => this.update()));
        this.update();
    }

    async load(lessonId: string, exId?: string): Promise<void> {
        if (lessonId !== this.lessonId) {
            this.lessonId = lessonId;
            this.ex = {};
            this.demo = undefined;
            const saved = this.s.store.quiz[lessonId] ?? [];
            this.quiz = Object.fromEntries(saved.map((a, i) => [i, a]).filter(([, a]) => a >= 0));
            this.active = undefined;
        }
        const l = this.lesson;
        if (l) {
            this.title.label = l.title;
            await this.s.svc.markSeen(l.id);
            await this.s.refreshStore();
        }
        this.update();
        if (exId) { await this.openEx(exId); }
        this.node.querySelector(exId ? `[data-ex="${exId}"]` : '.acad-l-top')?.scrollIntoView({ block: 'start' });
    }

    private get lesson(): Lesson | undefined { return this.lessonId ? this.s.lesson(this.lessonId) : undefined; }
    private ui(id: string): ExUi { return (this.ex[id] ??= { hint: 0, solution: false }); }

    private async openEx(id: string): Promise<void> {
        const hit = this.s.exercise(id);
        if (!hit) { return; }
        const u = this.ui(id);
        this.active = id;
        try {
            u.dir = await this.s.svc.prepare(id);
            await this.editors.open(FileUri.create(u.dir).resolve(hit.ex.main), { mode: 'activate', widgetOptions: { area: 'main' } });
        } catch (e) { this.nav.msg.error((e as Error).message); }
        this.update();
    }

    private async openFile(ex: Ex, name: string): Promise<void> {
        const u = this.ui(ex.id);
        if (!u.dir) { u.dir = await this.s.svc.prepare(ex.id); }
        await this.editors.open(FileUri.create(u.dir).resolve(name), { mode: 'activate', widgetOptions: { area: 'main' } });
    }

    private async run(ex: Ex): Promise<void> {
        const l = this.lesson!;
        const u = this.ui(ex.id);
        if (!u.dir) { u.dir = await this.s.svc.prepare(ex.id); }
        u.running = true; this.update();
        try {
            await this.cmds.executeCommand(CommonCommands.SAVE_ALL.id);
            const before = lessonDone(l, passedSet(this.s.store));
            u.res = await this.s.svc.run({ ex: ex.id, dir: u.dir });
            if (u.res.phase === 'test' || u.res.phase === 'compile') {
                await this.s.svc.record({ lesson: l.id, ex: ex.id, ev: ex.kind === 'debug' ? 'debug' : 'exercise', at: Date.now(), passed: u.res.ok, hint: u.hint, solution: u.solution });
                await this.s.refreshStore();
                if (!before && lessonDone(l, passedSet(this.s.store))) {
                    // Lesson complete: its review cards enter the spaced-review schedule.
                    for (const c of l.cards ?? []) { if (!this.s.store.cards[c.id]) { await this.s.svc.gradeCard(c.id, 'good'); } }
                    await this.s.refreshStore();
                    this.nav.msg.info(`Lesson complete: ${l.title}`);
                }
            }
        } catch (e) {
            this.nav.msg.error((e as Error).message);
        } finally {
            u.running = false;
            this.update();
        }
    }

    private async reveal(ex: Ex): Promise<void> {
        const ok = await new ConfirmDialog({
            title: 'Show the full solution?',
            msg: 'You can still finish the exercise, but it will count as assisted, not independent mastery.',
            ok: 'Show solution', cancel: 'Keep trying'
        }).open();
        if (ok) { this.ui(ex.id).solution = true; this.ui(ex.id).hint = ex.hints.length; this.update(); }
    }

    private async reset(ex: Ex): Promise<void> {
        const ok = await new ConfirmDialog({ title: 'Reset to starter code?', msg: 'Your current files are moved to .academy-backup in the exercise folder.', ok: 'Reset' }).open();
        if (!ok) { return; }
        this.ui(ex.id).dir = await this.s.svc.reset(ex.id);
        this.ui(ex.id).res = undefined;
        await this.openEx(ex.id);
    }

    private async askTutor(ex?: Ex): Promise<void> {
        const l = this.lesson!;
        let code = '';
        if (ex) {
            const u = this.ui(ex.id);
            try { if (u.dir) { code = (await this.files.read(FileUri.create(u.dir).resolve(ex.main))).value; } } catch { /* not created yet */ }
        }
        const ctx = [`Lesson: ${l.title}`, l.concept, ex ? `Exercise: ${ex.title}\n${ex.prompt}` : '', code ? `Student code (${ex!.main}):\n${code}` : '',
            ex && this.ui(ex.id).res ? `Last test result:\n${JSON.stringify(this.ui(ex.id).res!.tests)}\n${this.ui(ex.id).res!.stderr.slice(0, 2000)}` : ''].filter(Boolean).join('\n\n');
        await this.nav.openTutor(ex?.kind === 'debug' ? 'debug' : 'socratic', undefined, ctx);
    }

    private async runDemo(): Promise<void> {
        this.demoRunning = true; this.update();
        try { this.demo = await this.s.svc.runDemo(this.lessonId!); } catch (e) { this.nav.msg.error((e as Error).message); }
        this.demoRunning = false; this.update();
    }

    protected render(): React.ReactNode {
        const l = this.lesson;
        if (!l) { return <div className='acad-empty'>Open a lesson from a course syllabus.</div>; }
        const c = this.s.course(l.course);
        const mod = c?.modules.find(m => m.id === l.module);
        const passed = passedSet(this.s.store);
        const order = c ? c.modules.flatMap(m => m.lessons).filter(id => this.s.lesson(id)) : [];
        const next = order[order.indexOf(l.id) + 1];
        const prev = order[order.indexOf(l.id) - 1];
        const canDemo = l.demo && !['sql', 'html', 'css'].includes(l.demo.lang);

        return <div className='acad-l'>
            <div className='acad-l-top'>
                <div className='acad-eyebrow'>{c?.short} · {mod?.title} · {l.minutes} min</div>
                <h1>{l.title}</h1>
                {l.needs === 'mac' && <div className='acad-note warn'><Icon name='warning' /> Needs macOS (Xcode). Read along now; run it on a Mac or the cloud Mac runner.</div>}
            </div>

            <section className='acad-l-sec'><h3><span className='n'>1</span> Concept</h3><Md src={l.concept} /></section>

            {l.demo && <section className='acad-l-sec'>
                <h3><span className='n'>2</span> Demonstration</h3>
                <Code code={l.demo.code} lang={l.demo.lang} />
                {l.demo.note && <Md src={l.demo.note} className='acad-muted' />}
                {canDemo && <Btn kind='secondary' disabled={this.demoRunning} onClick={() => this.runDemo()}><Icon name='play' /> {this.demoRunning ? 'Running…' : 'Run it'}</Btn>}
                {this.demo && <Output r={this.demo} />}
            </section>}

            {l.walk?.length ? <section className='acad-l-sec'>
                <h3><span className='n'>3</span> Walkthrough</h3>
                <div className='acad-walk'>{l.walk.map((w, i) => <div key={i} className='acad-walk-row'>
                    <Code code={w.code} lang={l.demo?.lang ?? l.exercises[0]?.lang} /><Md src={w.note} />
                </div>)}</div>
            </section> : null}

            {l.quiz?.length ? <section className='acad-l-sec'>
                <h3><span className='n'>4</span> Knowledge check</h3>
                {l.quiz.map((q, qi) => {
                    const pick = this.quiz[qi];
                    return <div key={qi} className='acad-quiz'>
                        <Md src={q.q} />
                        {q.code && <Code code={q.code} lang={l.demo?.lang ?? l.exercises[0]?.lang} />}
                        <div className='acad-quiz-opts'>{q.options.map((o, oi) => {
                            const state = pick === undefined ? '' : oi === q.answer ? 'right' : oi === pick ? 'wrong' : 'dim';
                            return <button key={oi} className={`acad-quiz-opt ${state}`} disabled={pick !== undefined}
                                onClick={() => { this.quiz[qi] = oi; this.s.svc.saveQuiz(l.id, l.quiz!.map((_, i) => this.quiz[i] ?? -1)); this.update(); }}>
                                <Md src={o} /></button>;
                        })}</div>
                        {pick !== undefined && <div className={`acad-quiz-why ${pick === q.answer ? 'right' : 'wrong'}`}>
                            <b>{pick === q.answer ? 'Correct.' : 'Not quite.'}</b> <Md src={q.why} />
                            {pick !== q.answer && <Btn kind='ghost' onClick={() => { delete this.quiz[qi]; this.update(); }}>Try again</Btn>}
                        </div>}
                    </div>;
                })}
            </section> : null}

            <section className='acad-l-sec'>
                <h3><span className='n'>5</span> Practice</h3>
                {l.exercises.map(ex => this.renderEx(ex, passed.has(ex.id)))}
            </section>

            {l.realWorld && <section className='acad-l-sec'><h3><span className='n'>6</span> In the real world</h3><Md src={l.realWorld} /></section>}
            {l.cards?.length ? <section className='acad-l-sec'><h3><span className='n'>7</span> Review</h3>
                <div className='acad-muted'>{l.cards.length} concept{l.cards.length > 1 ? 's' : ''} from this lesson join your review queue when you finish its exercises. They come back on an adaptive schedule.</div>
            </section> : null}

            <div className='acad-l-foot'>
                {prev ? <Btn kind='ghost' onClick={() => this.load(prev)}><Icon name='arrow-left' /> Previous</Btn> : <span />}
                <Btn kind='ghost' onClick={() => this.askTutor()}><Icon name='comment-discussion' /> Ask the tutor</Btn>
                {next ? <Btn kind={lessonDone(l, passed) ? 'primary' : 'secondary'} onClick={() => this.load(next)}>Next lesson <Icon name='arrow-right' /></Btn> : <span />}
            </div>
        </div>;
    }

    private renderEx(ex: Ex, done: boolean): React.ReactNode {
        const u = this.ui(ex.id);
        const k = EX_KIND[ex.kind];
        const isActive = this.active === ex.id;
        const files = Object.keys(ex.files);
        return <div key={ex.id} data-ex={ex.id} className={`acad-ex ${isActive ? 'active' : ''} ${done ? 'done' : ''}`}>
            <div className='acad-ex-head'>
                <span className={`acad-ex-kind ${ex.kind}`}><Icon name={k.icon} /> {k.label}</span>
                <b>{ex.title}</b>
                <span className='acad-muted'>{LANG_NAMES[ex.lang]}</span>
                {done && <Pill kind='ok'>PASSED</Pill>}
            </div>
            <Md src={ex.prompt} />
            {!isActive ? <Btn onClick={() => this.openEx(ex.id)}><Icon name='go-to-file' /> {done ? 'Open again' : 'Start'}</Btn> : <>
                {files.length > 1 && <div className='acad-ex-files'>{files.map(f => <a key={f} onClick={() => this.openFile(ex, f)}><Icon name='file-code' /> {f}</a>)}</div>}
                <div className='acad-ex-actions'>
                    <Btn disabled={u.running} onClick={() => this.run(ex)}><Icon name={u.running ? 'loading' : 'play'} /> {u.running ? 'Running…' : 'Run tests'}</Btn>
                    {u.hint < ex.hints.length && !u.solution && <Btn kind='secondary' onClick={() => { u.hint++; this.update(); }}>Hint {u.hint + 1}/{ex.hints.length}</Btn>}
                    {!u.solution && <Btn kind='ghost' onClick={() => this.reveal(ex)}>Solution</Btn>}
                    <Btn kind='ghost' onClick={() => this.askTutor(ex)} title='Ask the AI tutor (guides, does not give the answer)'><Icon name='comment-discussion' /></Btn>
                    <Btn kind='ghost' onClick={() => this.reset(ex)} title='Reset to starter code'><Icon name='discard' /></Btn>
                </div>
                {u.hint > 0 && <div className='acad-hints'>{ex.hints.slice(0, u.hint).map((h, i) =>
                    <div key={i} className='acad-hint'><span className='acad-hint-n'>{i + 1}</span><Md src={h} /></div>)}
                    {u.hint >= 5 && !u.solution && <div className='acad-muted'>Hints at this level mark the attempt as assisted.</div>}</div>}
                {u.solution && <div className='acad-solution'><div className='acad-eyebrow'>REFERENCE SOLUTION · ASSISTED</div>
                    {Object.entries(ex.solution).map(([f, c]) => <div key={f}><div className='acad-muted'>{f}</div><Code code={c} lang={ex.lang} /></div>)}</div>}
                {u.res && <Output r={u.res} />}
            </>}
        </div>;
    }
}

const Output = ({ r }: { r: RunRes }) => <div className={`acad-out ${r.ok ? 'ok' : 'bad'}`}>
    {r.phase === 'tools' && <div className='acad-out-head'><Icon name='tools' /> {r.stderr}</div>}
    {r.phase === 'compile' && <div className='acad-out-head'><Icon name='error' /> Did not compile</div>}
    {r.tests.length > 0 && <div className='acad-tests'>{r.tests.map((t, i) => <div key={i} className={`acad-test ${t.ok ? 'ok' : 'bad'}`}>
        <Icon name={t.ok ? 'pass-filled' : 'error'} /><span>{t.name}</span>{t.msg && <span className='acad-test-msg'>{t.msg}</span>}</div>)}</div>}
    {r.phase === 'test' && r.tests.length > 0 && <div className='acad-out-sum'>{r.ok ? 'All tests passed' : `${r.tests.filter(t => t.ok).length}/${r.tests.length} passed`} · {r.ms} ms</div>}
    {r.stdout.trim() && <><div className='acad-out-label'>Output</div><pre>{r.stdout}</pre></>}
    {r.stderr.trim() && r.phase !== 'tools' && <><div className='acad-out-label'>{r.phase === 'compile' ? 'Compiler' : 'Errors'}</div><pre className='err'>{r.stderr}</pre></>}
</div>;

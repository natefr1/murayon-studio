import { ReactNode } from '@theia/core/shared/react';
import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { codicon } from '@theia/core/lib/browser/widgets/widget';
import { open, OpenerService } from '@theia/core/lib/browser/opener-service';
import { StorageService } from '@theia/core/lib/browser/storage-service';
import { CommandService } from '@theia/core/lib/common/command';
import URI from '@theia/core/lib/common/uri';
import { EditorManager } from '@theia/editor/lib/browser/editor-manager';
import { WorkspaceService } from '@theia/workspace/lib/browser/workspace-service';
import { ScmService } from '@theia/scm/lib/browser/scm-service';
import { relPath } from '../common/notes.js';
import { ScanResult, ScanService } from '../common/scan-protocol.js';
import { Mark } from './brand.js';
import { Cmd } from './commands.js';
import { NotesService } from './notes-service.js';
import { ProjectService } from './project-service.js';
import { RunService } from './run-service.js';

export const DASHBOARD_ID = 'murayon.home';
const RECENT_KEY = 'murayon.recentFiles:';

interface GitInfo { branch?: string; groups: { label: string; count: number }[] }

/**
 * Project dashboard. With a folder open: run target, git state, recent files,
 * notes and TODO/FIXME markers. Without one: start actions and recent projects.
 */
@injectable()
export class Dashboard extends ReactWidget {
    @inject(CommandService) protected cmds!: CommandService;
    @inject(WorkspaceService) protected wss!: WorkspaceService;
    @inject(ProjectService) protected proj!: ProjectService;
    @inject(RunService) protected runs!: RunService;
    @inject(NotesService) protected notes!: NotesService;
    @inject(ScanService) protected scanner!: ScanService;
    @inject(ScmService) protected scm!: ScmService;
    @inject(EditorManager) protected editors!: EditorManager;
    @inject(StorageService) protected storage!: StorageService;
    @inject(OpenerService) protected opener!: OpenerService;

    private recentProjects: string[] = [];
    private recentFiles: string[] = [];
    private noteList: { uri: URI; name: string }[] = [];
    private scan?: ScanResult;
    private scanning = false;
    private git: GitInfo = { groups: [] };

    @postConstruct()
    protected init(): void {
        this.id = DASHBOARD_ID;
        this.title.label = 'Overview';
        this.title.caption = 'Project overview';
        this.title.iconClass = codicon('dashboard');
        this.title.closable = true;
        this.addClass('mu-dash');
        this.node.tabIndex = -1;
        this.toDispose.push(this.proj.onChange(() => this.reload()));
        this.toDispose.push(this.runs.onChange(() => this.update()));
        this.toDispose.push(this.scm.onDidChangeSelectedRepository(r => { this.watchRepo(); this.update(); }));
        this.toDispose.push(this.editors.onCurrentEditorChanged(w => { if (w) { this.remember(w.editor.uri); } }));
        this.watchRepo();
        this.reload();
    }

    protected override onActivateRequest(msg: import('@theia/core/shared/@lumino/messaging').Message): void {
        super.onActivateRequest(msg);
        this.node.focus();
    }

    private repoSub?: { dispose(): void };
    private watchRepo(): void {
        this.repoSub?.dispose();
        const repo = this.scm.selectedRepository;
        if (repo) {
            this.repoSub = repo.provider.onDidChange(() => { this.readGit(); this.update(); });
            this.toDispose.push(this.repoSub);
        }
        this.readGit();
    }

    private readGit(): void {
        const p = this.scm.selectedRepository?.provider;
        const title = p?.statusBarCommands?.[0]?.title ?? '';
        this.git = {
            branch: title.replace(/\$\([^)]*\)\s*/g, '').trim() || undefined,
            groups: (p?.groups ?? []).map(g => ({ label: g.label, count: g.resources.length })).filter(g => g.count > 0)
        };
    }

    private rootKey(): string | undefined {
        return this.proj.state.root?.toString();
    }

    private async remember(uri: URI): Promise<void> {
        const key = this.rootKey();
        if (!key || uri.scheme !== 'file' || !uri.toString().startsWith(key)) { return; }
        this.recentFiles = [uri.toString(), ...this.recentFiles.filter(u => u !== uri.toString())].slice(0, 8);
        await this.storage.setData(RECENT_KEY + key, this.recentFiles);
        this.update();
    }

    private async reload(): Promise<void> {
        this.recentProjects = (await this.wss.recentWorkspaces()).slice(0, 8);
        const key = this.rootKey();
        this.recentFiles = key ? await this.storage.getData<string[]>(RECENT_KEY + key, []) : [];
        this.noteList = key ? await this.notes.list() : [];
        this.update();
        if (key && !this.scanning) { this.rescan(); }
    }

    private async rescan(): Promise<void> {
        const root = this.proj.state.root;
        if (!root) { return; }
        this.scanning = true; this.update();
        try { this.scan = await this.scanner.scan(root.path.fsPath()); } catch { this.scan = undefined; }
        this.scanning = false; this.update();
    }

    private run = (id: string, ...args: unknown[]) => () => { this.cmds.executeCommand(id, ...args); };
    private openAt = (file: string, line: number) => () => {
        open(this.opener, URI.fromFilePath(file), { selection: { start: { line, character: 0 }, end: { line, character: 0 } } });
    };

    protected render(): ReactNode {
        return this.proj.state.root ? this.renderProject() : this.renderStart();
    }

    private renderStart(): ReactNode {
        return <div className='mu-dash-inner'>
            <header className='mu-dash-hero'>
                <Mark size={34} />
                <div>
                    <div className='mu-dash-title'>MURAYON <span>STUDIO</span></div>
                    <div className='mu-dash-sub'>Open a project to begin.</div>
                </div>
            </header>
            <div className='mu-dash-grid'>
                <section className='mu-card'>
                    <h3>Start</h3>
                    <Row icon='folder-opened' label='Open folder…' hint='Ctrl+K Ctrl+O' onClick={this.run('workspace:openFolder')} />
                    <Row icon='new-folder' label='New project…' onClick={this.run(Cmd.newProject.id)} />
                    <Row icon='window' label='Workspaces' hint='Ctrl+Alt+0' onClick={this.run(Cmd.launcher.id)} />
                </section>
                <section className='mu-card'>
                    <h3>Recent projects</h3>
                    {this.recentProjects.length === 0 && <div className='mu-empty'>Nothing yet.</div>}
                    {this.recentProjects.map(r => {
                        const u = new URI(r);
                        return <Row key={r} icon='repo' label={u.path.base} hint={u.path.dir.fsPath()} onClick={() => this.wss.open(u)} />;
                    })}
                </section>
            </div>
        </div>;
    }

    private renderProject(): ReactNode {
        const p = this.proj.state;
        const root = p.root!;
        const name = p.manifest?.name ?? root.path.base;
        const plan = this.runs.plan;
        const rootFs = root.path.fsPath();
        const todos = this.scan?.todos ?? [];
        return <div className='mu-dash-inner'>
            <header className='mu-dash-head'>
                <div className='mu-dash-id'>
                    <div className='mu-dash-name'>{name}</div>
                    <div className='mu-dash-path'>{rootFs}</div>
                </div>
                <div className='mu-dash-actions'>
                    <button className='mu-btn mu-btn-primary' disabled={!plan} onClick={this.run(Cmd.run.id)}
                        title={plan ? plan.command : 'Open a source file to run it'}>
                        <span className={codicon('play')} />{plan ? `Run ${plan.label}` : 'Nothing to run'}
                    </button>
                    <button className='mu-btn' onClick={this.run(Cmd.log.id)}><span className={codicon('edit')} />Log entry</button>
                </div>
            </header>

            <div className='mu-dash-grid'>
                <section className='mu-card'>
                    <h3>Source control</h3>
                    {this.scm.selectedRepository
                        ? <>
                            <div className='mu-kv'><span>Branch</span><span className='mu-num'>{this.git.branch ?? '—'}</span></div>
                            {this.git.groups.length === 0
                                ? <div className='mu-empty'>Working tree clean.</div>
                                : this.git.groups.map(g => <div key={g.label} className='mu-kv'><span>{g.label}</span><span className='mu-num'>{g.count}</span></div>)}
                            <Row icon='source-control' label='Open source control' onClick={this.run('scmView:toggle')} />
                        </>
                        : <div className='mu-empty'>Not a Git repository.</div>}
                </section>

                <section className='mu-card'>
                    <h3>Recent files</h3>
                    {this.recentFiles.length === 0 && <div className='mu-empty'>Files you open appear here.</div>}
                    {this.recentFiles.map(u => {
                        const uri = new URI(u);
                        return <Row key={u} icon='file' label={uri.path.base} hint={relPath(rootFs, uri.path.dir.fsPath()) ?? ''}
                            onClick={() => open(this.opener, uri)} />;
                    })}
                </section>

                <section className='mu-card'>
                    <h3>Notes</h3>
                    {this.noteList.length === 0 && <div className='mu-empty'>No notes yet. Use the note icon on any open file.</div>}
                    {this.noteList.map(n => <Row key={n.uri.toString()} icon='note' label={n.name} onClick={() => open(this.opener, n.uri)} />)}
                </section>

                <section className='mu-card mu-card-wide'>
                    <h3>
                        TODO &amp; FIXME
                        <span className='mu-h3-meta'>
                            {this.scanning ? 'scanning…' : this.scan ? `${todos.length}${this.scan.truncated ? '+' : ''} in ${this.scan.files} files` : ''}
                            <button className='mu-icon-btn' title='Rescan' onClick={() => this.rescan()}><span className={codicon('refresh')} /></button>
                        </span>
                    </h3>
                    {!this.scanning && todos.length === 0 && <div className='mu-empty'>No markers found.</div>}
                    <div className='mu-todos'>
                        {todos.slice(0, 60).map((t, i) => <button key={i} className='mu-todo' onClick={this.openAt(t.file, t.line)}>
                            <span className={`mu-tag mu-tag-${t.tag.toLowerCase()}`}>{t.tag}</span>
                            <span className='mu-todo-text'>{t.text || '—'}</span>
                            <span className='mu-todo-loc'>{t.rel}:{t.line + 1}</span>
                        </button>)}
                    </div>
                </section>
            </div>
        </div>;
    }
}

const Row = ({ icon, label, hint, onClick }: { icon: string; label: string; hint?: string; onClick: () => void }) =>
    <button className='mu-row' onClick={onClick} title={hint}>
        <span className={codicon(icon)} />
        <span className='mu-row-label'>{label}</span>
        {hint && <span className='mu-row-hint'>{hint}</span>}
    </button>;

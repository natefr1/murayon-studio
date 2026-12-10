import { injectable, inject, postConstruct } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { Widget } from '@theia/core/lib/browser/widgets/widget';
import { StorageService } from '@theia/core/lib/browser/storage-service';
import { CommandService } from '@theia/core/lib/common/command';
import URI from '@theia/core/lib/common/uri';
import { WorkspaceService } from '@theia/workspace/lib/browser/workspace-service';
import { ReactNode } from '@theia/core/shared/react';
import { statusLabel, WsDef } from '../common/workspaces.js';
import { WsService } from './ws-service.js';
import { ProjectService } from './project-service.js';
import { Mark } from './brand.js';
import { Glyph } from './glyphs.js';
import { Cmd } from './commands.js';

const STARTUP_KEY = 'murayon.launcher.startup';

/**
 * Full-window start screen: pick a workspace and a project. Only workspaces
 * that work are tiles; the rest are listed as coming next.
 */
@injectable()
export class Launcher extends ReactWidget {
    @inject(WsService) protected ws!: WsService;
    @inject(ProjectService) protected proj!: ProjectService;
    @inject(StorageService) protected storage!: StorageService;
    @inject(CommandService) protected cmds!: CommandService;
    @inject(WorkspaceService) protected wss!: WorkspaceService;

    private sel = 0;
    private startup = true;
    private recent: string[] = [];
    private prevFocus?: Element | null;

    @postConstruct()
    protected init(): void {
        this.id = 'murayon.launcher';
        this.addClass('mu-launcher');
        this.node.tabIndex = -1;
        this.toDispose.push(this.proj.onChange(() => this.update()));
        this.storage.getData<boolean>(STARTUP_KEY, true).then(v => { this.startup = v; this.update(); });
    }

    async showAtStartup(): Promise<boolean> {
        return this.storage.getData<boolean>(STARTUP_KEY, true);
    }

    get open(): boolean { return this.isAttached; }

    private tiles(): WsDef[] { return this.ws.built(); }

    async present(): Promise<void> {
        if (this.isAttached) { return; }
        this.recent = (await this.wss.recentWorkspaces()).slice(0, 6);
        this.sel = Math.max(0, this.tiles().findIndex(w => w.id === this.ws.active.id));
        this.prevFocus = document.activeElement;
        Widget.attach(this, document.body);
        window.addEventListener('keydown', this.onKey);
        this.update();
        requestAnimationFrame(() => this.node.focus());
    }

    dismiss(): void {
        if (!this.isAttached) { return; }
        window.removeEventListener('keydown', this.onKey);
        Widget.detach(this);
        (this.prevFocus as HTMLElement | null)?.focus?.();
    }

    private async pick(w: WsDef): Promise<void> {
        this.dismiss();
        await this.ws.switch(w.id);
    }

    private go(id: string, ...args: unknown[]) {
        return () => { this.dismiss(); this.cmds.executeCommand(id, ...args); };
    }

    /** Window-level so it works wherever focus is; yields to dialogs and outside text fields. */
    private onKey = (e: KeyboardEvent) => {
        if (document.querySelector('.dialogOverlay')) { return; }
        const t = e.target as HTMLElement | null;
        if (t && !this.node.contains(t) && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) { return; }
        if (e.ctrlKey || e.altKey || e.metaKey) { return; }
        const all = this.tiles();
        const n = all.length;
        const move = (d: number) => { this.sel = (this.sel + d + n) % n; this.update(); e.preventDefault(); };
        switch (e.key) {
            case 'ArrowRight': case 'ArrowDown': return move(1);
            case 'ArrowLeft': case 'ArrowUp': return move(-1);
            case 'Enter': case ' ': e.preventDefault(); this.pick(all[this.sel]); return;
            case 'Escape': e.preventDefault(); this.dismiss(); return;
        }
        const k = Number(e.key);
        if (k >= 1 && k <= n) { e.preventDefault(); this.pick(all[k - 1]); }
    };

    private toggleStartup = async () => {
        this.startup = !this.startup;
        await this.storage.setData(STARTUP_KEY, this.startup);
        this.update();
    };

    protected render(): ReactNode {
        const tiles = this.tiles();
        const soon = this.ws.reg.all().filter(w => w.status === 'planned');
        const p = this.proj.state;
        return <div className='mu-l'>
            <div className='mu-l-glow' aria-hidden='true' />
            <div className='mu-l-body'>
                <header className='mu-l-head'>
                    <Mark size={40} />
                    <div>
                        <div className='mu-l-title'>MURAYON <span>STUDIO</span></div>
                        <div className='mu-l-sub'>{p.root ? `Project · ${p.manifest?.name ?? p.root.path.base}` : 'No project open'}</div>
                    </div>
                </header>

                <div className='mu-l-cols'>
                    <section>
                        <div className='mu-l-label'>Workspaces</div>
                        <div className='mu-l-tiles' role='listbox'>
                            {tiles.map((w, i) => <button key={w.id} role='option' aria-selected={i === this.sel}
                                className={`mu-l-tile${i === this.sel ? ' mu-l-sel' : ''}`}
                                onMouseEnter={() => { this.sel = i; this.update(); }} onClick={() => this.pick(w)}>
                                <Glyph id={w.id} size={36} />
                                <div className='mu-l-tile-text'>
                                    <div className='mu-l-name'>{w.label}<span className='mu-l-key'>{i + 1}</span></div>
                                    <div className='mu-l-desc'>{w.summary}</div>
                                </div>
                                {w.status === 'partial' && <span className='mu-pill mu-pill-partial'>{statusLabel(w.status)}</span>}
                            </button>)}
                        </div>
                        {soon.length > 0 && <div className='mu-l-soon'>
                            <span className='mu-l-label'>Coming next</span>
                            {soon.sort((a, b) => a.phase - b.phase).map(w => <span key={w.id} className='mu-l-chip' title={w.summary}>{w.label}</span>)}
                        </div>}
                    </section>

                    <section>
                        <div className='mu-l-label'>Projects</div>
                        <div className='mu-l-list'>
                            <button className='mu-l-item' onClick={this.go('workspace:openFolder')}><span className='mu-l-item-name'>Open folder…</span></button>
                            <button className='mu-l-item' onClick={this.go(Cmd.newProject.id)}><span className='mu-l-item-name'>New project…</span></button>
                            {this.recent.map(r => {
                                const u = new URI(r);
                                return <button key={r} className='mu-l-item' onClick={() => { this.dismiss(); this.wss.open(u); }}>
                                    <span className='mu-l-item-name'>{u.path.base}</span>
                                    <span className='mu-l-item-path'>{u.path.dir.fsPath()}</span>
                                </button>;
                            })}
                        </div>
                    </section>
                </div>

                <footer className='mu-l-foot'>
                    <span><kbd>1</kbd>–<kbd>{tiles.length}</kbd> open · <kbd>Esc</kbd> close</span>
                    <label className='mu-l-check'>
                        <input type='checkbox' checked={this.startup} onChange={this.toggleStartup} /> Show on startup
                    </label>
                </footer>
            </div>
        </div>;
    }
}

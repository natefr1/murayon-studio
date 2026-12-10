import { injectable, inject, postConstruct } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { Widget } from '@theia/core/lib/browser/widgets/widget';
import { StorageService } from '@theia/core/lib/browser/storage-service';
import { CommandService } from '@theia/core/lib/common/command';
import { ReactNode } from '@theia/core/shared/react';
import { statusLabel, WsDef } from '../common/workspaces.js';
import { WsService } from './ws-service.js';
import { ProjectService } from './project-service.js';
import { Mark } from '@murayon/base/lib/browser/brand.js';
import { Glyph } from './glyphs.js';
import { Cmd } from './commands.js';

const STARTUP_KEY = 'murayon.launcher.startup';
const COLS = 3;

/**
 * Full-window workspace launcher shown when Studio opens ("mode select").
 * Every workspace is listed with its real status; picking a planned one opens
 * its roadmap panel, never a mock tool.
 */
@injectable()
export class Launcher extends ReactWidget {
    @inject(WsService) protected ws!: WsService;
    @inject(ProjectService) protected proj!: ProjectService;
    @inject(StorageService) protected storage!: StorageService;
    @inject(CommandService) protected cmds!: CommandService;

    private sel = 0;
    private startup = true;
    private prevFocus?: Element | null;

    @postConstruct()
    protected init(): void {
        this.id = 'murayon.launcher';
        this.addClass('mu-launcher');
        this.node.tabIndex = -1;
        this.toDispose.push(this.proj.onChange(() => this.update()));
        this.storage.getData<boolean>(STARTUP_KEY, true).then(v => { this.startup = v; this.update(); });
    }

    /** Whether the launcher should appear at startup (user preference, default on). */
    async showAtStartup(): Promise<boolean> {
        return this.storage.getData<boolean>(STARTUP_KEY, true);
    }

    get open(): boolean {
        return this.isAttached;
    }

    present(): void {
        if (this.isAttached) { return; }
        const all = this.ws.reg.all();
        this.sel = Math.max(0, all.findIndex(w => w.id === this.ws.active.id));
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

    private run(id: string) {
        return () => { this.dismiss(); this.cmds.executeCommand(id); };
    }

    /**
     * Window-level so navigation keeps working wherever focus lands. Yields to
     * dialogs (e.g. workspace trust) and to text fields outside the launcher.
     */
    private onKey = (e: KeyboardEvent) => {
        if (document.querySelector('.dialogOverlay')) { return; }
        const t = e.target as HTMLElement | null;
        if (t && !this.node.contains(t) && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) { return; }
        if (e.ctrlKey || e.altKey || e.metaKey) { return; }
        const all = this.ws.reg.all();
        const n = all.length;
        const move = (d: number) => { this.sel = (this.sel + d + n) % n; this.update(); e.preventDefault(); };
        switch (e.key) {
            case 'ArrowRight': return move(1);
            case 'ArrowLeft': return move(-1);
            case 'ArrowDown': return move(this.sel + COLS < n ? COLS : 0);
            case 'ArrowUp': return move(this.sel - COLS >= 0 ? -COLS : 0);
            case 'Enter': case ' ': e.preventDefault(); this.pick(all[this.sel]); return;
            case 'Escape': e.preventDefault(); this.dismiss(); return;
        }
        const k = Number(e.key);
        if (k >= 1 && k <= Math.min(9, n)) { e.preventDefault(); this.pick(all[k - 1]); }
    };

    private toggleStartup = async () => {
        this.startup = !this.startup;
        await this.storage.setData(STARTUP_KEY, this.startup);
        this.update();
    };

    protected render(): ReactNode {
        const all = this.ws.reg.all();
        const p = this.proj.state;
        const name = p.manifest?.name ?? p.root?.path.base;
        return <div className='mu-l'>
            <div className='mu-l-grid-bg' aria-hidden='true' />
            <header className='mu-l-head'>
                <div className='mu-l-brand'>
                    <Mark size={26} />
                    <div>
                        <div className='mu-l-title'>MURAYON <span>STUDIO</span></div>
                        <div className='mu-l-sub'>Select a workspace</div>
                    </div>
                </div>
                <div className='mu-l-project'>
                    <span className='mu-l-project-label'>Project</span>
                    <span className='mu-l-project-name'>{name ?? 'None open'}</span>
                    <button className='mu-l-ghost' onClick={this.run('workspace:openFolder')}>Open folder…</button>
                    <button className='mu-l-ghost' onClick={this.run(Cmd.newProject.id)}>New project…</button>
                </div>
            </header>

            <div className='mu-l-tiles' role='listbox' aria-label='Workspaces'>
                {all.map((w, i) => <button key={w.id} role='option' aria-selected={i === this.sel}
                    className={`mu-l-tile mu-l-${w.status}${i === this.sel ? ' mu-l-sel' : ''}`}
                    onMouseEnter={() => { this.sel = i; this.update(); }}
                    onClick={() => this.pick(w)}>
                    <div className='mu-l-tile-top'>
                        <span className='mu-l-idx'>{String(i + 1).padStart(2, '0')}</span>
                        <span className={`mu-pill mu-pill-${w.status}`}>{statusLabel(w.status)}</span>
                    </div>
                    <Glyph id={w.id} />
                    <div className='mu-l-name'>{w.label}</div>
                    <div className='mu-l-desc'>{w.summary}</div>
                    <div className='mu-l-foot'>
                        {w.status === 'planned'
                            ? <span>Roadmap · Phase {w.phase}</span>
                            : <span>{w.caps.filter(c => c.status === 'available').length} of {w.caps.length} capabilities ready</span>}
                        <span className='mu-l-enter'>{i === this.sel ? 'Enter ↵' : ''}</span>
                    </div>
                </button>)}
            </div>

            <footer className='mu-l-foot-bar'>
                <span><kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
                <span><kbd>Enter</kbd> Open</span>
                <span><kbd>1</kbd>–<kbd>9</kbd> Quick select</span>
                <span><kbd>Esc</kbd> Continue in {this.ws.active.label}</span>
                <span className='mu-l-spacer' />
                <label className='mu-l-check'>
                    <input type='checkbox' checked={this.startup} onChange={this.toggleStartup} /> Show at startup
                </label>
                <span className='mu-dim'>Reopen with <kbd>Ctrl+Alt+0</kbd> or the MURAYON mark</span>
            </footer>
        </div>;
    }
}

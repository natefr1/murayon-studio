import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { codicon } from '@theia/core/lib/browser/widgets/widget';
import { CommandService } from '@theia/core/lib/common/command';
import { Wordmark } from '@murayon/base/lib/browser/brand.js';
import { ReactNode } from '@theia/core/shared/react';
import { WsService } from './ws-service.js';
import { ProjectService } from './project-service.js';
import { ComputeClient } from './compute-client.js';
import { Cmd } from './commands.js';

export const TOPBAR_ID = 'murayon.topbar';
export const BRAND_ID = 'murayon.brand';

/** Wordmark at the far left of the title row, before the menu. */
@injectable()
export class BrandBar extends ReactWidget {
    @inject(CommandService) protected cmds!: CommandService;

    @postConstruct()
    protected init(): void {
        this.id = BRAND_ID;
        this.addClass('mu-brandbar');
        this.update();
    }
    protected render(): ReactNode {
        return <button className='mu-brand-btn' title='Workspace launcher (Ctrl+Alt+0)'
            onClick={() => this.cmds.executeCommand(Cmd.launcher.id)}><Wordmark /></button>;
    }
}

/**
 * Compact command bar under the window title bar: brand, project, workspace
 * selector, command palette, global search, run/build/simulate, compute and
 * agent status.
 */
@injectable()
export class TopBar extends ReactWidget {
    @inject(CommandService) protected cmds!: CommandService;
    @inject(WsService) protected ws!: WsService;
    @inject(ProjectService) protected proj!: ProjectService;
    @inject(ComputeClient) protected compute!: ComputeClient;

    @postConstruct()
    protected init(): void {
        this.id = TOPBAR_ID;
        this.addClass('mu-topbar');
        this.toDispose.push(this.ws.onChange(() => this.update()));
        this.toDispose.push(this.proj.onChange(() => this.update()));
        this.toDispose.push(this.compute.onSnap(() => this.update()));
        const release = this.compute.use();
        this.toDispose.push({ dispose: release });
        this.update();
    }

    private run = (id: string) => () => { this.cmds.executeCommand(id); };

    protected render(): ReactNode {
        const p = this.proj.state;
        const name = p.manifest?.name ?? p.root?.path.base;
        const w = this.ws.active;
        const s = this.compute.last;
        return <div className='mu-tb'>
            <div className='mu-tb-left'>
                <span className='mu-tb-sep' />
                <button className='mu-tb-btn mu-tb-project' title={p.root?.path.fsPath() ?? 'No folder open'}
                    onClick={this.run(name ? 'workspace:openRecent' : 'workspace:openFolder')}>
                    <span className={codicon(p.plain ? 'folder' : 'project')} />
                    <span>{name ?? 'No project'}</span>
                    {!p.plain && p.issues.some(i => i.severity === 'error') &&
                        <span className={`${codicon('error')} mu-tb-err`} title='Manifest has errors — see Problems' />}
                </button>
                <button className='mu-tb-btn mu-tb-ws' title='Switch workspace' onClick={this.run(Cmd.switchWs.id)}>
                    <span className={codicon(w.icon)} />
                    <span>{w.label}</span>
                    <span className={codicon('chevron-down')} />
                </button>
            </div>

            <button className='mu-tb-search' onClick={this.run('workbench.action.showCommands')} title='Command palette (Ctrl+Shift+P)'>
                <span className={codicon('search')} />
                <span>Search commands, files and symbols</span>
                <kbd>Ctrl+Shift+P</kbd>
            </button>

            <div className='mu-tb-right'>
                <button className='mu-tb-icon' title='Go to file (Ctrl+P)' onClick={this.run('file-search.openFile')}>
                    <span className={codicon('go-to-file')} />
                </button>
                <button className='mu-tb-icon' title='Search in files' onClick={this.run('search-in-workspace.open')}>
                    <span className={codicon('search-fuzzy')} />
                </button>
                <span className='mu-tb-sep' />
                <button className='mu-tb-icon' title='Run task…' onClick={this.run('task:run')}>
                    <span className={codicon('play')} />
                </button>
                <button className='mu-tb-icon' title='Run build task' onClick={this.run(Cmd.build.id)}>
                    <span className={codicon('tools')} />
                </button>
                <button className='mu-tb-icon' disabled title='Simulate — not available (Physics workspace, phase 3)'>
                    <span className={codicon('pulse')} />
                </button>
                <span className='mu-tb-sep' />
                <button className='mu-tb-chip' title='Open Compute workspace' onClick={() => this.ws.switch('compute')}>
                    <span className={codicon('server')} />
                    <span className='mu-num'>{s ? `${s.cpu.toFixed(0).padStart(2, ' ')}%` : '–'}</span>
                    {s?.gpus?.[0] && <span className='mu-num mu-dim'>{`GPU ${s.gpus[0].util.toFixed(0)}%`}</span>}
                </button>
                <button className='mu-tb-chip' title='Agents — not connected' onClick={this.run(Cmd.agents.id)}>
                    <span className={codicon('comment-discussion')} />
                    <span>JARED</span>
                    <span className='mu-dot mu-dot-off' />
                </button>
            </div>
        </div>;
    }
}

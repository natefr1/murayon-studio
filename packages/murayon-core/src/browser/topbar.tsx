import { ReactNode } from '@theia/core/shared/react';
import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { codicon } from '@theia/core/lib/browser/widgets/widget';
import { CommandService } from '@theia/core/lib/common/command';
import { Wordmark } from './brand.js';
import { ProjectService } from './project-service.js';
import { RunService } from './run-service.js';
import { Cmd } from './commands.js';

export const TOPBAR_ID = 'murayon.topbar';

/**
 * The only bar at the top: emblem (workspaces), project switcher, one search
 * field, and Run. Window controls follow on the right (Electron).
 */
@injectable()
export class TopBar extends ReactWidget {
    @inject(CommandService) protected cmds!: CommandService;
    @inject(ProjectService) protected proj!: ProjectService;
    @inject(RunService) protected runs!: RunService;

    @postConstruct()
    protected init(): void {
        this.id = TOPBAR_ID;
        this.addClass('mu-topbar');
        this.toDispose.push(this.proj.onChange(() => this.update()));
        this.toDispose.push(this.runs.onChange(() => this.update()));
        this.update();
    }

    private run = (id: string) => () => { this.cmds.executeCommand(id); };

    protected render(): ReactNode {
        const p = this.proj.state;
        const name = p.manifest?.name ?? p.root?.path.base;
        const plan = this.runs.plan;
        return <div className='mu-tb'>
            <div className='mu-tb-left'>
                <button className='mu-tb-brand' title='Workspaces (Ctrl+Alt+0)' onClick={this.run(Cmd.launcher.id)}><Wordmark /></button>
                <button className='mu-tb-project' title={p.root ? `${p.root.path.fsPath()} — switch project` : 'Open a project'}
                    onClick={this.run(Cmd.switchProject.id)}>
                    <span>{name ?? 'Open project'}</span>
                    {!p.plain && p.issues.some(i => i.severity === 'error') &&
                        <span className={`${codicon('error')} mu-tb-err`} title='Project manifest has errors' />}
                    <span className={codicon('chevron-down')} />
                </button>
            </div>

            <button className='mu-tb-search' onClick={this.run('file-search.openFile')} title='Search files — type > for commands'>
                <span className={codicon('search')} />
                <span className='mu-tb-search-text'>Search files, or type <b>&gt;</b> for commands</span>
                <kbd>Ctrl P</kbd>
            </button>

            <div className='mu-tb-right'>
                <button className='mu-tb-run' disabled={!plan} onClick={this.run(Cmd.run.id)}
                    title={plan ? `${plan.command}  (Ctrl+F5)` : 'Open a source file to run it'}>
                    <span className={codicon('play')} />
                    <span className='mu-tb-run-label'>{plan ? plan.label : 'Run'}</span>
                </button>
            </div>
        </div>;
    }
}

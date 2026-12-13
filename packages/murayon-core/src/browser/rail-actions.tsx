import { ReactNode } from '@theia/core/shared/react';
import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { codicon } from '@theia/core/lib/browser/widgets/widget';
import { CommandService } from '@theia/core/lib/common/command';
import { RunService } from './run-service.js';
import { Cmd } from './commands.js';
import { Mark } from './brand.js';

export const RAIL_ACTIONS_ID = 'murayon.rail.actions';

/**
 * Action group in the left rail, directly under the view icons (after Run & Debug):
 * Run, quick open, switch project, workspaces. Lives outside the title bar so
 * nothing interactive sits in the window's drag region.
 */
@injectable()
export class RailActions extends ReactWidget {
    @inject(CommandService) protected cmds!: CommandService;
    @inject(RunService) protected runs!: RunService;

    @postConstruct()
    protected init(): void {
        this.id = RAIL_ACTIONS_ID;
        this.addClass('mu-rail-actions');
        this.toDispose.push(this.runs.onChange(() => this.update()));
        this.update();
    }

    private go = (id: string) => () => { this.cmds.executeCommand(id); };

    protected render(): ReactNode {
        const plan = this.runs.plan;
        return <div className='mu-rail'>
            <span className='mu-rail-sep' />
            <button className={`mu-rail-btn mu-rail-run${plan ? ' mu-ready' : ''}`} onClick={this.go(Cmd.run.id)}
                title={plan ? `Run ${plan.label}  (Ctrl+F5)\n${plan.command}` : 'Run (Ctrl+F5) — open a source file'}>
                <span className={codicon('play')} />
            </button>
            <button className='mu-rail-btn' onClick={this.go('file-search.openFile')} title='Go to file or command (Ctrl+P, then > for commands)'>
                <span className={codicon('go-to-file')} />
            </button>
            <button className='mu-rail-btn' onClick={this.go(Cmd.switchProject.id)} title='Switch project'>
                <span className={codicon('repo')} />
            </button>
            <button className='mu-rail-btn mu-rail-ws' onClick={this.go(Cmd.launcher.id)} title='Workspaces (Ctrl+Alt+0)'>
                <Mark size={18} />
            </button>
        </div>;
    }
}

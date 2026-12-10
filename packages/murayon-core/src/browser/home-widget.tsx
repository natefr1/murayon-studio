import React from '@theia/core/shared/react';
import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { codicon } from '@theia/core/lib/browser/widgets/widget';
import { CommandService } from '@theia/core/lib/common/command';
import { WorkspaceService } from '@theia/workspace/lib/browser/workspace-service';
import URI from '@theia/core/lib/common/uri';
import { Mark } from '@murayon/base/lib/browser/brand.js';
import { Pill } from './ws-panel.js';
import { WsService } from './ws-service.js';
import { ProjectService } from './project-service.js';
import { Cmd } from './commands.js';

export const HOME_ID = 'murayon.home';

@injectable()
export class HomeWidget extends ReactWidget {
    @inject(CommandService) protected cmds!: CommandService;
    @inject(WorkspaceService) protected wss!: WorkspaceService;
    @inject(WsService) protected ws!: WsService;
    @inject(ProjectService) protected proj!: ProjectService;

    private recent: string[] = [];

    @postConstruct()
    protected init(): void {
        this.id = HOME_ID;
        this.title.label = 'Home';
        this.title.caption = 'MURAYON Studio Home';
        this.title.iconClass = codicon('home');
        this.title.closable = true;
        this.addClass('mu-home');
        this.wss.recentWorkspaces().then(r => { this.recent = r.slice(0, 8); this.update(); });
        this.toDispose.push(this.proj.onChange(() => this.update()));
        this.update();
    }

    private run = (id: string, ...args: unknown[]) => () => { this.cmds.executeCommand(id, ...args); };

    protected render(): React.ReactNode {
        const p = this.proj.state;
        return <div className='mu-home-inner'>
            <header className='mu-home-head'>
                <Mark size={30} />
                <div>
                    <div className='mu-home-title'>MURAYON <span>STUDIO</span></div>
                    <div className='mu-home-sub'>MK1 · Core platform</div>
                </div>
            </header>

            <div className='mu-home-cols'>
                <section>
                    <h3>Start</h3>
                    <Action icon='new-folder' label='New project…' keys='' onClick={this.run(Cmd.newProject.id)} />
                    <Action icon='folder-opened' label='Open folder…' onClick={this.run('workspace:openFolder')} />
                    {p.root && p.plain && <Action icon='gear' label='Initialize MURAYON manifest in this folder…' onClick={this.run(Cmd.initProject.id)} />}
                    {!p.plain && <Action icon='json' label='Open project manifest' onClick={this.run(Cmd.openManifest.id)} />}
                    <Action icon='terminal' label='New terminal' onClick={this.run('terminal:new')} />
                    <Action icon='symbol-color' label='Command palette' keys='Ctrl+Shift+P' onClick={this.run('workbench.action.showCommands')} />

                    <h3>Recent</h3>
                    {this.recent.length === 0 && <div className='mu-dim'>No recent folders.</div>}
                    {this.recent.map(r => {
                        const u = new URI(r);
                        return <button key={r} className='mu-link' title={u.path.fsPath()}
                            onClick={() => this.wss.open(u)}>
                            <span className='mu-link-name'>{u.path.base}</span>
                            <span className='mu-link-path'>{u.path.dir.fsPath()}</span>
                        </button>;
                    })}
                </section>

                <section>
                    <h3>Workspaces</h3>
                    <table className='mu-table'>
                        <tbody>
                            {this.ws.reg.all().map(w => <tr key={w.id} onClick={() => this.ws.switch(w.id)}>
                                <td><span className={codicon(w.icon)} /></td>
                                <td>{w.label}</td>
                                <td><Pill status={w.status} /></td>
                                <td className='mu-dim'>{w.status === 'planned' ? `Phase ${w.phase}` : ''}</td>
                            </tr>)}
                        </tbody>
                    </table>
                    <p className='mu-dim mu-small'>
                        Status is shown as implemented. Planned workspaces contain no simulated tools or sample results.
                    </p>
                </section>
            </div>
        </div>;
    }
}

const Action = ({ icon, label, keys, onClick }: { icon: string; label: string; keys?: string; onClick: () => void }) =>
    <button className='mu-action' onClick={onClick}>
        <span className={codicon(icon)} />
        <span className='mu-action-label'>{label}</span>
        {keys && <kbd>{keys}</kbd>}
    </button>;

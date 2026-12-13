import '../../src/browser/style/index.css';

import { ContainerModule } from '@theia/core/shared/inversify';
import { CommandContribution } from '@theia/core/lib/common/command';
import { MenuContribution } from '@theia/core/lib/common/menu';
import { PreferenceContribution, PreferenceSchema } from '@theia/core/lib/common/preferences';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application-contribution';
import { KeybindingContribution } from '@theia/core/lib/browser/keybinding';
import { TabBarToolbarContribution } from '@theia/core/lib/browser/shell/tab-bar-toolbar';
import { WidgetFactory } from '@theia/core/lib/browser/widget-manager';
import { ServiceConnectionProvider } from '@theia/core/lib/browser/messaging/service-connection-provider';
import { COMPUTE_PATH, ComputeService } from '../common/compute-protocol.js';
import { SCAN_PATH, ScanService } from '../common/scan-protocol.js';
import { ComputeClient } from './compute-client.js';
import { WsService, WS_PANEL_PREFIX } from './ws-service.js';
import { ProjectService } from './project-service.js';
import { WsPanel, WsPanelOptions } from './ws-panel.js';
import { Dashboard, DASHBOARD_ID } from './dashboard.js';
import { AgentsWidget, AGENTS_ID } from './agents-widget.js';
import { TopBar, TOPBAR_ID } from './topbar.js';
import { RailActions, RAIL_ACTIONS_ID } from './rail-actions.js';
import { MurayonContribution } from './contribution.js';
import { Launcher } from './launcher.js';
import { RunService, RUN_COMMANDS_PREF } from './run-service.js';
import { NotesService } from './notes-service.js';
import { MurayonShell } from './shell.js';
import { MathWidget, MATH_ID } from './math/math-widget.js';
import { ApplicationShell } from '@theia/core/lib/browser/shell/application-shell';

const schema: PreferenceSchema = {
    properties: {
        [RUN_COMMANDS_PREF]: {
            type: 'object',
            additionalProperties: { type: 'string' },
            default: {},
            markdownDescription: 'One-click Run commands per file extension, overriding the built-in ones. ' +
                'Use `${file}`, `${fileNoExt}`, `${dir}`, `${root}`. Example: `{ ".svl": "svl run ${file}" }`.'
        }
    }
};

export default new ContainerModule((bind, _unbind, _isBound, rebind) => {
    bind(MurayonShell).toSelf().inSingletonScope();
    rebind(ApplicationShell).toService(MurayonShell);
    bind(PreferenceContribution).toConstantValue({ schema });
    bind(ComputeService).toDynamicValue(ctx => ServiceConnectionProvider.createProxy<ComputeService>(ctx.container, COMPUTE_PATH)).inSingletonScope();
    bind(ScanService).toDynamicValue(ctx => ServiceConnectionProvider.createProxy<ScanService>(ctx.container, SCAN_PATH)).inSingletonScope();
    bind(ComputeClient).toSelf().inSingletonScope();
    bind(WsService).toSelf().inSingletonScope();
    bind(ProjectService).toSelf().inSingletonScope();
    bind(RunService).toSelf().inSingletonScope();
    bind(NotesService).toSelf().inSingletonScope();
    bind(Launcher).toSelf().inSingletonScope();

    bind(MurayonContribution).toSelf().inSingletonScope();
    for (const id of [FrontendApplicationContribution, CommandContribution, MenuContribution, KeybindingContribution, TabBarToolbarContribution]) {
        bind(id).toService(MurayonContribution);
    }

    bind(WidgetFactory).toDynamicValue(ctx => ({
        id: WS_PANEL_PREFIX.slice(0, -1),
        createWidget: (opts: { id: string }) => {
            const child = ctx.container.createChild();
            const def = ctx.container.get(WsService).reg.get(opts.id);
            if (!def) { throw new Error(`Unknown workspace '${opts.id}'`); }
            child.bind(WsPanelOptions).toConstantValue({ def });
            child.bind(WsPanel).toSelf();
            return child.get(WsPanel);
        }
    })).inSingletonScope();

    const single = <T>(id: string, cls: new (...a: never[]) => T) => {
        bind(cls).toSelf().inSingletonScope();
        bind(WidgetFactory).toDynamicValue(ctx => ({ id, createWidget: () => ctx.container.get(cls) })).inSingletonScope();
    };
    single(DASHBOARD_ID, Dashboard);
    single(AGENTS_ID, AgentsWidget); // not shown; kept so layouts saved by 0.1.x restore cleanly
    single(TOPBAR_ID, TopBar);
    single(RAIL_ACTIONS_ID, RailActions);
    single(MATH_ID, MathWidget);
});

import '../../src/browser/style/index.css';

import { ContainerModule } from '@theia/core/shared/inversify';
import { CommandContribution } from '@theia/core/lib/common/command';
import { MenuContribution } from '@theia/core/lib/common/menu';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application-contribution';
import { KeybindingContribution } from '@theia/core/lib/browser/keybinding';
import { WidgetFactory } from '@theia/core/lib/browser/widget-manager';
import { ServiceConnectionProvider } from '@theia/core/lib/browser/messaging/service-connection-provider';
import { COMPUTE_PATH, ComputeService } from '../common/compute-protocol.js';
import { ComputeClient } from './compute-client.js';
import { WsService, WS_PANEL_PREFIX } from './ws-service.js';
import { ProjectService } from './project-service.js';
import { WsPanel, WsPanelOptions } from './ws-panel.js';
import { HomeWidget, HOME_ID } from './home-widget.js';
import { AgentsWidget, AGENTS_ID } from './agents-widget.js';
import { BrandBar, BRAND_ID, TopBar, TOPBAR_ID } from './topbar.js';
import { MurayonContribution } from './contribution.js';
import { Launcher } from './launcher.js';

export default new ContainerModule(bind => {
    bind(ComputeService).toDynamicValue(ctx => ServiceConnectionProvider.createProxy<ComputeService>(ctx.container, COMPUTE_PATH)).inSingletonScope();
    bind(ComputeClient).toSelf().inSingletonScope();
    bind(WsService).toSelf().inSingletonScope();
    bind(ProjectService).toSelf().inSingletonScope();
    bind(Launcher).toSelf().inSingletonScope();

    bind(MurayonContribution).toSelf().inSingletonScope();
    for (const id of [FrontendApplicationContribution, CommandContribution, MenuContribution, KeybindingContribution]) {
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
    single(HOME_ID, HomeWidget);
    single(AGENTS_ID, AgentsWidget);
    single(TOPBAR_ID, TopBar);
    single(BRAND_ID, BrandBar);
});

import '../../src/browser/style/academy.css';

import { ContainerModule, inject, injectable } from '@theia/core/shared/inversify';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application-contribution';
import { ApplicationShell } from '@theia/core/lib/browser/shell/application-shell';
import { WidgetFactory } from '@theia/core/lib/browser/widget-manager';
import { ServiceConnectionProvider } from '@theia/core/lib/browser/messaging/service-connection-provider';
import { CommandContribution, CommandRegistry } from '@theia/core/lib/common/command';
import { MessageService } from '@theia/core/lib/common/message-service';
import { ACADEMY_PATH, AcademyService } from '../common/run-protocol.js';
import { AcademyState, View } from './state.js';
import { AcademyNav, HUB_ID, LESSON_ID, TUTOR_ID } from './nav.js';
import { HubWidget } from './hub-widget.js';
import { LessonWidget } from './lesson-widget.js';
import { TutorWidget } from './tutor-widget.js';

const go = (id: string, label: string, v: View) => ({ cmd: { id: `academy.go.${id}`, category: 'Academy', label }, v });
const GO = [
    go('overview', 'Overview', { v: 'overview' }), go('courses', 'Courses', { v: 'courses' }), go('review', 'Review', { v: 'review' }),
    go('debug', 'Debugging Lab', { v: 'debug' }), go('projects', 'Projects', { v: 'projects' }), go('tools', 'Toolchains', { v: 'tools' }),
    go('settings', 'Settings', { v: 'settings' })
];

@injectable()
export class AcademyContribution implements FrontendApplicationContribution, CommandContribution {
    @inject(AcademyState) protected s!: AcademyState;
    @inject(AcademyNav) protected nav!: AcademyNav;
    @inject(ApplicationShell) protected shell!: ApplicationShell;
    @inject(MessageService) protected msg!: MessageService;

    async onStart(): Promise<void> {
        await this.s.load();
        // Opening the hub is enough; the lesson panel appears when a lesson starts.
        await this.nav.openHub();
        this.shell.collapsePanel('bottom');
        if (this.s.tools.length && this.s.tools.filter(t => t.found).length <= 2) { this.s.go({ v: 'tools' }); }
        this.contentCheck();
    }

    /** New lessons arrive without reinstalling. */
    private async contentCheck(): Promise<void> {
        const u = await this.s.svc.checkContent().catch(() => undefined);
        if (!u?.available) { return; }
        const r = await this.msg.info(`New course content ${u.version} is available.${u.notes ? ` ${u.notes}` : ''}`, 'Install', 'Later');
        if (r !== 'Install') { return; }
        const done = await this.s.svc.installContent();
        if (done.error) { this.msg.error(done.error); return; }
        await this.s.load();
        this.msg.info(`Course content updated to ${done.version}.`);
    }

    registerCommands(reg: CommandRegistry): void {
        reg.registerCommand({ id: 'academy.open', category: 'Academy', label: 'Open Academy' }, { execute: () => this.nav.openHub() });
        reg.registerCommand({ id: 'academy.tutor', category: 'Academy', label: 'Open AI Tutor' }, { execute: () => this.nav.openTutor() });
        for (const g of GO) { reg.registerCommand(g.cmd, { execute: async () => { await this.nav.openHub(); this.s.go(g.v); } }); }
    }
}

export default new ContainerModule(bind => {
    bind(AcademyService).toDynamicValue(ctx => ServiceConnectionProvider.createProxy<AcademyService>(ctx.container, ACADEMY_PATH)).inSingletonScope();
    bind(AcademyState).toSelf().inSingletonScope();
    bind(AcademyNav).toSelf().inSingletonScope();
    bind(AcademyContribution).toSelf().inSingletonScope();
    bind(FrontendApplicationContribution).toService(AcademyContribution);
    bind(CommandContribution).toService(AcademyContribution);

    const single = <T>(id: string, cls: new (...a: never[]) => T) => {
        bind(cls).toSelf().inSingletonScope();
        bind(WidgetFactory).toDynamicValue(ctx => ({ id, createWidget: () => ctx.container.get(cls) })).inSingletonScope();
    };
    single(HUB_ID, HubWidget);
    single(LESSON_ID, LessonWidget);
    single(TUTOR_ID, TutorWidget);
});

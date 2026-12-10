import { ContainerModule, inject, injectable } from '@theia/core/shared/inversify';
import { Emitter } from '@theia/core/lib/common/event';
import { CommandContribution, CommandRegistry } from '@theia/core/lib/common/command';
import { MessageService } from '@theia/core/lib/common/message-service';
import { PreferenceContribution, PreferenceSchema, PreferenceService } from '@theia/core/lib/common/preferences';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application-contribution';
import { StatusBar } from '@theia/core/lib/browser/status-bar/status-bar';
import { StatusBarAlignment } from '@theia/core/lib/browser/status-bar/status-bar-types';
import { ElectronIpcConnectionProvider } from '@theia/core/lib/electron-browser/messaging/electron-ipc-connection-source';
import {
    UPDATE_PATH, UpdateChannel, UpdateClient, UpdateMode, UpdateService, UpdateState, updateLabel
} from '../common/update-protocol.js';

const MODE = 'murayon.updates.mode';
const CHANNEL = 'murayon.updates.channel';

export const updateSchema: PreferenceSchema = {
    properties: {
        [MODE]: {
            type: 'string', enum: ['notify', 'auto', 'off'], default: 'notify',
            enumDescriptions: [
                'Check for updates and ask before downloading.',
                'Download updates in the background and install them when Studio closes.',
                'Never contact the update server.'
            ],
            description: 'How MURAYON Studio handles over-the-air updates. A check fetches only a small version manifest; no usage data is sent.'
        },
        [CHANNEL]: {
            type: 'string', enum: ['stable', 'beta'], default: 'stable',
            description: 'Update channel. Beta also offers pre-release builds.'
        }
    }
};

const Cmd = {
    check: { id: 'murayon.updates.check', category: 'MURAYON', label: 'Check for Updates' },
    download: { id: 'murayon.updates.download', category: 'MURAYON', label: 'Download Update' },
    install: { id: 'murayon.updates.install', category: 'MURAYON', label: 'Restart to Update' }
};

/**
 * RPC client handed to the Electron-main proxy. It has no dependencies, so the
 * proxy can be created without needing UpdateUi (which itself needs the proxy).
 */
@injectable()
export class UpdateEvents implements UpdateClient {
    private emitter = new Emitter<UpdateState>();
    readonly onDidChange = this.emitter.event;
    onState(s: UpdateState): void { this.emitter.fire(s); }
}

/** Receives state pushes from Electron main and keeps the UI in sync. */
@injectable()
export class UpdateUi implements FrontendApplicationContribution, CommandContribution {
    @inject(UpdateService) protected svc!: UpdateService;
    @inject(PreferenceService) protected prefs!: PreferenceService;
    @inject(StatusBar) protected status!: StatusBar;
    @inject(MessageService) protected msg!: MessageService;
    @inject(UpdateEvents) protected events!: UpdateEvents;

    private s?: UpdateState;
    private announced = new Set<string>();
    private manual = false;

    async onStart(): Promise<void> {
        this.events.onDidChange(s => this.onState(s));
        await this.prefs.ready;
        await this.push();
        this.prefs.onPreferenceChanged(e => {
            if (e.preferenceName === MODE || e.preferenceName === CHANNEL) { this.push(); }
        });
        this.onState(await this.svc.state());
    }

    private push(): Promise<void> {
        return this.svc.configure({
            mode: this.prefs.get<UpdateMode>(MODE, 'notify'),
            channel: this.prefs.get<UpdateChannel>(CHANNEL, 'stable')
        });
    }

    onState(s: UpdateState): void {
        const prev = this.s?.phase;
        this.s = s;
        const text = updateLabel(s);
        if (text && s.phase !== 'checking') {
            this.status.setElement('murayon.update', {
                text: `$(${s.phase === 'ready' ? 'debug-restart' : s.phase === 'error' ? 'warning' : 'cloud-download'}) ${text}`,
                alignment: StatusBarAlignment.RIGHT, priority: 300,
                tooltip: s.phase === 'error' ? s.reason : s.notes ?? `MURAYON Studio ${s.current} → ${s.version}`,
                command: s.phase === 'available' ? Cmd.download.id : s.phase === 'ready' ? Cmd.install.id : Cmd.check.id
            });
        } else {
            this.status.removeElement('murayon.update');
        }

        if (s.phase === 'available' && s.version && !this.announced.has(`a${s.version}`)
            && this.prefs.get<UpdateMode>(MODE, 'notify') === 'notify') {
            this.announced.add(`a${s.version}`);
            this.msg.info(`MURAYON Studio ${s.version} is available (you have ${s.current}).`, 'Download', 'Later')
                .then(r => { if (r === 'Download') { this.svc.download(); } });
        }
        if (s.phase === 'ready' && s.version && !this.announced.has(`r${s.version}`)) {
            this.announced.add(`r${s.version}`);
            this.msg.info(`MURAYON Studio ${s.version} is ready. It installs when you restart.`, 'Restart now', 'On next launch')
                .then(r => { if (r === 'Restart now') { this.svc.install(); } });
        }
        if (this.manual && prev === 'checking') {
            this.manual = false;
            if (s.phase === 'none') { this.msg.info(`MURAYON Studio ${s.current} is up to date.`); }
            if (s.phase === 'error') { this.msg.warn(`Update check failed: ${s.reason ?? 'unknown error'}`); }
        }
    }

    registerCommands(reg: CommandRegistry): void {
        reg.registerCommand(Cmd.check, {
            execute: async () => {
                const st = await this.svc.state();
                if (st.phase === 'disabled') { this.msg.info(st.reason ?? 'Updates are not available for this build.'); return; }
                this.manual = true;
                const r = await this.svc.check();
                if (r.phase !== 'checking') { this.manual = false; this.onState(r); if (r.phase === 'none') { this.msg.info(`MURAYON Studio ${r.current} is up to date.`); } }
            }
        });
        reg.registerCommand(Cmd.download, {
            isEnabled: () => this.s?.phase === 'available',
            execute: () => this.svc.download()
        });
        reg.registerCommand(Cmd.install, {
            isEnabled: () => this.s?.phase === 'ready',
            execute: () => this.svc.install()
        });
    }
}

export default new ContainerModule(bind => {
    bind(PreferenceContribution).toConstantValue({ schema: updateSchema });
    bind(UpdateEvents).toSelf().inSingletonScope();
    bind(UpdateUi).toSelf().inSingletonScope();
    bind(UpdateService).toDynamicValue(ctx =>
        ElectronIpcConnectionProvider.createProxy<UpdateService>(ctx.container, UPDATE_PATH, ctx.container.get(UpdateEvents))
    ).inSingletonScope();
    bind(FrontendApplicationContribution).toService(UpdateUi);
    bind(CommandContribution).toService(UpdateUi);
});

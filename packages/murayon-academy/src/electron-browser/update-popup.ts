import { ContainerModule, inject, injectable } from '@theia/core/shared/inversify';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application-contribution';
import { CommandContribution, CommandRegistry } from '@theia/core/lib/common/command';
import { MessageService } from '@theia/core/lib/common/message-service';
import { ElectronIpcConnectionProvider } from '@theia/core/lib/electron-browser/messaging/electron-ipc-connection-source';
import { UPDATE_PATH, UpdateClient, UpdateService, UpdateState } from '@murayon/base/lib/common/update-protocol.js';

const SKIP_KEY = 'academy.update.skip';

/**
 * Launch update popup (like SpinTech): when a newer version is found the window shows
 * a modal with the release notes and Update now / Skip this version / Later.
 */
@injectable()
export class UpdatePopup implements FrontendApplicationContribution, CommandContribution, UpdateClient {
    @inject(UpdateService) protected svc!: UpdateService;
    @inject(MessageService) protected msg!: MessageService;

    private s?: UpdateState;
    private el?: HTMLElement;
    private manual = false;

    async onStart(): Promise<void> {
        await this.svc.configure({ mode: 'notify', channel: 'stable' });
        this.onState(await this.svc.state());
    }

    onState(s: UpdateState): void {
        const prev = this.s?.phase;
        this.s = s;
        if (s.phase === 'available' && s.version) {
            if (this.manual || localStorage.getItem(SKIP_KEY) !== s.version) { this.show(s); }
        } else if (s.phase === 'downloading' || s.phase === 'ready' || s.phase === 'error') {
            if (this.el) { this.render(s); }
        }
        if (this.manual && prev === 'checking' && s.phase === 'none') { this.msg.info(`MURAYON Academy ${s.current} is up to date.`); this.manual = false; }
    }

    private show(s: UpdateState): void {
        if (!this.el) {
            this.el = document.createElement('div');
            this.el.className = 'acad-upd-overlay';
            document.body.appendChild(this.el);
        }
        this.render(s);
    }

    private close(): void { this.el?.remove(); this.el = undefined; this.manual = false; }

    private render(s: UpdateState): void {
        if (!this.el) { return; }
        const esc = (t: string) => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));
        const notes = (s.notes ?? '').split('\n').map(l => l.trim()).filter(Boolean).slice(0, 12)
            .map(l => `<li>${esc(l.replace(/^[-*•]\s*/, ''))}</li>`).join('');
        const body = s.phase === 'downloading'
            ? `<div class="acad-upd-prog"><div style="width:${Math.round(s.percent ?? 0)}%"></div></div><div class="acad-upd-sub">Downloading… ${Math.round(s.percent ?? 0)}%</div>`
            : s.phase === 'ready' ? '<div class="acad-upd-sub">Downloaded. The Academy restarts to finish installing.</div>'
                : s.phase === 'error' ? `<div class="acad-upd-sub err">Update failed: ${esc(s.reason ?? 'unknown error')}</div>`
                    : notes ? `<ul class="acad-upd-notes">${notes}</ul>` : '';
        const btns = s.phase === 'available'
            ? '<button data-a="later" class="acad-btn ghost">Later</button><button data-a="skip" class="acad-btn secondary">Skip this version</button><button data-a="update" class="acad-btn primary">Update now</button>'
            : s.phase === 'ready' ? '<button data-a="later" class="acad-btn ghost">On next launch</button><button data-a="install" class="acad-btn primary">Restart now</button>'
                : s.phase === 'error' ? '<button data-a="later" class="acad-btn primary">Close</button>' : '';
        this.el.innerHTML = `<div class="acad-upd" role="dialog" aria-modal="true">
            <div class="acad-upd-eyebrow">UPDATE AVAILABLE</div>
            <div class="acad-upd-title">MURAYON Academy ${esc(s.version ?? '')}</div>
            <div class="acad-upd-sub">You have ${esc(s.current)}.</div>${body}
            <div class="acad-upd-btns">${btns}</div></div>`;
        this.el.querySelectorAll('button').forEach(b => b.addEventListener('click', () => this.act(b.dataset.a!)));
    }

    private act(a: string): void {
        if (a === 'update') { this.svc.download(); this.render({ ...this.s!, phase: 'downloading', percent: 0 }); }
        if (a === 'install') { this.svc.install(); }
        if (a === 'skip' && this.s?.version) { localStorage.setItem(SKIP_KEY, this.s.version); this.close(); }
        if (a === 'later') { this.close(); }
    }

    registerCommands(reg: CommandRegistry): void {
        reg.registerCommand({ id: 'academy.update.check', category: 'Academy', label: 'Check for Updates' }, {
            execute: async () => {
                const st = await this.svc.state();
                if (st.phase === 'disabled') { this.msg.info(st.reason ?? 'Updates are not available for this build.'); return; }
                this.manual = true;
                const r = await this.svc.check();
                if (r.phase !== 'checking') { this.manual = r.phase === 'available'; this.onState(r); if (r.phase === 'none') { this.msg.info(`MURAYON Academy ${r.current} is up to date.`); } }
            }
        });
    }
}

export default new ContainerModule(bind => {
    bind(UpdatePopup).toSelf().inSingletonScope();
    bind(UpdateService).toDynamicValue(ctx => ElectronIpcConnectionProvider.createProxy<UpdateService>(ctx.container, UPDATE_PATH, ctx.container.get(UpdatePopup))).inSingletonScope();
    bind(FrontendApplicationContribution).toService(UpdatePopup);
    bind(CommandContribution).toService(UpdatePopup);
});

import { injectable } from '@theia/core/shared/inversify';
import { app } from '@theia/core/electron-shared/electron';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { AppUpdater, ProgressInfo, UpdateInfo } from 'electron-updater';
import {
    CHECK_EVERY_MS, FIRST_CHECK_DELAY_MS, UpdateClient, UpdateService, UpdateSettings, UpdateState
} from '../common/update-protocol.js';

/**
 * OTA updates through electron-updater, running in Electron main.
 * Feed location comes from electron-builder's `publish` config, baked into
 * resources/app-update.yml at package time.
 */
@injectable()
export class UpdaterMain implements UpdateService {
    private up?: AppUpdater;
    private clients = new Set<UpdateClient>();
    private timer?: ReturnType<typeof setInterval>;
    private first?: ReturnType<typeof setTimeout>;
    private settings: UpdateSettings = { mode: 'notify', channel: 'stable' };
    private s: UpdateState = { phase: 'idle', current: app.getVersion() };

    addClient(c: UpdateClient): void { this.clients.add(c); c.onState(this.s); }
    removeClient(c: UpdateClient): void { this.clients.delete(c); }

    private set(patch: Partial<UpdateState>): void {
        this.s = { ...this.s, ...patch };
        for (const c of this.clients) {
            try { c.onState(this.s); } catch { /* window closed */ }
        }
    }

    /** Lazily loads electron-updater so it costs nothing when updates are off. */
    private async updater(): Promise<AppUpdater | undefined> {
        if (this.up) { return this.up; }
        const why = this.unsupported();
        if (why) { this.set({ phase: 'disabled', reason: why }); return undefined; }
        const mod = await import('electron-updater');
        const up = (mod.autoUpdater ?? (mod as unknown as { default: { autoUpdater: AppUpdater } }).default.autoUpdater);
        up.autoDownload = false;
        up.autoInstallOnAppQuit = true;
        up.on('checking-for-update', () => this.set({ phase: 'checking', reason: undefined }));
        up.on('update-not-available', () => this.set({ phase: 'none', checkedAt: Date.now(), version: undefined }));
        up.on('update-available', (i: UpdateInfo) => {
            this.set({ phase: 'available', version: i.version, notes: notesOf(i), checkedAt: Date.now() });
            if (this.settings.mode === 'auto') { this.download().catch(() => undefined); }
        });
        up.on('download-progress', (p: ProgressInfo) => this.set({ phase: 'downloading', percent: p.percent, bytesPerSecond: p.bytesPerSecond }));
        up.on('update-downloaded', (i: UpdateInfo) => this.set({ phase: 'ready', version: i.version, percent: 100 }));
        up.on('error', (e: Error) => this.set({ phase: 'error', reason: e.message.split('\n')[0] }));
        this.up = up;
        return up;
    }

    private unsupported(): string | undefined {
        if (!app.isPackaged) { return 'Updates are disabled in development builds.'; }
        if (!fs.existsSync(path.join(process.resourcesPath, 'app-update.yml'))) {
            return 'This build has no update feed configured.';
        }
        if (process.platform === 'linux' && !process.env.APPIMAGE) {
            return 'Automatic updates on Linux require the AppImage build; update .deb installs with your package manager.';
        }
        return undefined;
    }

    async state(): Promise<UpdateState> {
        return this.s;
    }

    async configure(s: UpdateSettings): Promise<void> {
        this.settings = s;
        clearInterval(this.timer);
        clearTimeout(this.first);
        if (s.mode === 'off') {
            this.set({ phase: this.s.phase === 'ready' ? 'ready' : 'idle', reason: 'Automatic checks are off.' });
            return;
        }
        const up = await this.updater();
        if (!up) { return; }
        up.allowPrerelease = s.channel === 'beta';
        up.allowDowngrade = false;
        this.first = setTimeout(() => this.check().catch(() => undefined), FIRST_CHECK_DELAY_MS);
        this.timer = setInterval(() => this.check().catch(() => undefined), CHECK_EVERY_MS);
    }

    async check(): Promise<UpdateState> {
        const up = await this.updater();
        if (!up) { return this.s; }
        if (this.s.phase === 'downloading' || this.s.phase === 'ready') { return this.s; }
        try {
            await up.checkForUpdates();
        } catch (e) {
            this.set({ phase: 'error', reason: (e as Error).message.split('\n')[0] });
        }
        return this.s;
    }

    async download(): Promise<void> {
        const up = await this.updater();
        if (!up || this.s.phase !== 'available') { return; }
        this.set({ phase: 'downloading', percent: 0 });
        await up.downloadUpdate();
    }

    async install(): Promise<void> {
        if (this.s.phase !== 'ready' || !this.up) { return; }
        // Give the RPC reply a moment to reach the window before quitting.
        setTimeout(() => this.up!.quitAndInstall(false, true), 250);
    }
}

function notesOf(i: UpdateInfo): string | undefined {
    const n = i.releaseNotes;
    if (!n) { return undefined; }
    if (typeof n === 'string') { return n.replace(/<[^>]+>/g, '').trim(); }
    return n.map(x => `${x.version}: ${(x.note ?? '').replace(/<[^>]+>/g, '').trim()}`).join('\n');
}

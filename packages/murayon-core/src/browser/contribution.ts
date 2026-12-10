import { inject, injectable } from '@theia/core/shared/inversify';
import { CommandContribution, CommandRegistry } from '@theia/core/lib/common/command';
import { MenuContribution, MenuModelRegistry } from '@theia/core/lib/common/menu';
import { MessageService } from '@theia/core/lib/common/message-service';
import { QuickInputService } from '@theia/core/lib/common/quick-pick-service';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application-contribution';
import { KeybindingContribution, KeybindingRegistry } from '@theia/core/lib/browser/keybinding';
import { ApplicationShell } from '@theia/core/lib/browser/shell/application-shell';
import { WidgetManager } from '@theia/core/lib/browser/widget-manager';
import { CommonMenus } from '@theia/core/lib/browser/common-menus';
import { StatusBar } from '@theia/core/lib/browser/status-bar/status-bar';
import { StatusBarAlignment } from '@theia/core/lib/browser/status-bar/status-bar-types';
import { open, OpenerService } from '@theia/core/lib/browser/opener-service';
import { FileDialogService } from '@theia/filesystem/lib/browser/file-dialog/file-dialog-service';
import { WorkspaceService } from '@theia/workspace/lib/browser/workspace-service';
import { MonacoThemingService } from '@theia/monaco/lib/browser/monaco-theming-service';
import { TaskService } from '@theia/task/lib/browser/task-service';
import { checkName, TEMPLATES, Template } from '../common/manifest.js';
import { statusLabel } from '../common/workspaces.js';
import { Cmd } from './commands.js';
import { WsService, WS_PANEL_PREFIX } from './ws-service.js';
import { ProjectService } from './project-service.js';
import { ComputeClient, fmtBytes } from './compute-client.js';
import { HOME_ID } from './home-widget.js';
import { AGENTS_ID } from './agents-widget.js';
import { BRAND_ID, TOPBAR_ID } from './topbar.js';
import { MURAYON_THEMES } from './theme.js';
import { Launcher } from './launcher.js';

const MURAYON_MENU = [...CommonMenus.FILE_NEW, '0_murayon'];

@injectable()
export class MurayonContribution implements FrontendApplicationContribution, CommandContribution, MenuContribution, KeybindingContribution {
    @inject(ApplicationShell) protected shell!: ApplicationShell;
    @inject(WidgetManager) protected widgets!: WidgetManager;
    @inject(WsService) protected ws!: WsService;
    @inject(ProjectService) protected proj!: ProjectService;
    @inject(ComputeClient) protected compute!: ComputeClient;
    @inject(QuickInputService) protected quick!: QuickInputService;
    @inject(MessageService) protected msg!: MessageService;
    @inject(FileDialogService) protected dialogs!: FileDialogService;
    @inject(WorkspaceService) protected wss!: WorkspaceService;
    @inject(OpenerService) protected opener!: OpenerService;
    @inject(StatusBar) protected status!: StatusBar;
    @inject(MonacoThemingService) protected theming!: MonacoThemingService;
    @inject(TaskService) protected tasks!: TaskService;
    @inject(Launcher) protected launcher!: Launcher;

    initialize(): void {
        for (const t of MURAYON_THEMES) {
            this.theming.registerParsedTheme(t);
        }
    }

    async onStart(): Promise<void> {
        // Title row: [brand][menu][project · workspace][command search][actions][window controls].
        // Placement order is set in CSS so it is independent of insertion order.
        await this.shell.addWidget(await this.widgets.getOrCreateWidget(BRAND_ID), { area: 'top' });
        await this.shell.addWidget(await this.widgets.getOrCreateWidget(TOPBAR_ID), { area: 'top' });
        this.ws.onChange(() => this.updateStatus());
        this.proj.onChange(() => this.updateStatus());
        this.compute.onSnap(() => this.updateStatus());
        this.updateStatus();
    }

    async onDidInitializeLayout(): Promise<void> {
        if (await this.launcher.showAtStartup()) { this.launcher.present(); }
    }

    /** Runs only when there is no saved layout (first launch or after "Reset Workbench Layout"). */
    async initializeLayout(): Promise<void> {
        let rank = 200;
        for (const def of this.ws.reg.all()) {
            if (def.id === 'code') { continue; } // Code uses the standard Explorer
            const w = await this.widgets.getOrCreateWidget(WS_PANEL_PREFIX.slice(0, -1), { id: def.id });
            await this.shell.addWidget(w, { area: 'left', rank: rank++ });
        }
        const agents = await this.widgets.getOrCreateWidget(AGENTS_ID);
        await this.shell.addWidget(agents, { area: 'right', rank: 50 });
        const home = await this.widgets.getOrCreateWidget(HOME_ID);
        await this.shell.addWidget(home, { area: 'main' });
        await this.shell.activateWidget(HOME_ID);
    }

    private updateStatus(): void {
        const w = this.ws.active;
        this.status.setElement('murayon.ws', {
            text: `$(${w.icon}) ${w.label}`, alignment: StatusBarAlignment.LEFT, priority: 1000,
            tooltip: `Workspace: ${w.label} (${statusLabel(w.status)}) — click to switch`, command: Cmd.switchWs.id
        });
        const p = this.proj.state;
        const errs = p.issues.filter(i => i.severity === 'error').length;
        this.status.setElement('murayon.project', {
            text: p.plain ? (p.root ? '$(folder) Folder' : '$(circle-slash) No folder') : errs ? `$(error) Manifest ×${errs}` : '$(pass) Manifest',
            alignment: StatusBarAlignment.LEFT, priority: 999,
            tooltip: p.plain ? 'No MURAYON manifest (plain folder)' : errs ? 'Manifest has errors — open Problems' : `MURAYON project v${p.manifest?.schemaVersion}`,
            command: p.plain ? (p.root ? Cmd.initProject.id : 'workspace:openFolder') : errs ? 'problemsView:toggle' : Cmd.openManifest.id
        });
        const s = this.compute.last;
        if (s) {
            const gpu = s.gpus?.[0];
            this.status.setElement('murayon.compute', {
                text: `$(pulse) CPU ${s.cpu.toFixed(0)}%  MEM ${fmtBytes(s.memUsed)}${gpu ? `  GPU ${gpu.util.toFixed(0)}%` : ''}`,
                alignment: StatusBarAlignment.RIGHT, priority: 200,
                tooltip: gpu ? `${gpu.name}: ${(gpu.memUsed / 1024).toFixed(1)} / ${(gpu.memTotal / 1024).toFixed(1)} GB VRAM` : (s.gpuNote ?? ''),
                command: Cmd.switchWs.id, arguments: ['compute']
            });
        }
        this.status.setElement('murayon.exec', {
            text: '$(vm) Local', alignment: StatusBarAlignment.RIGHT, priority: 199,
            tooltip: 'Execution target: this machine. Remote workers are not configured.'
        });
        this.status.setElement('murayon.sim', {
            text: '$(circle-outline) Sim idle', alignment: StatusBarAlignment.RIGHT, priority: 198,
            tooltip: 'No simulation engine is installed in this build (Physics workspace, phase 3).'
        });
    }

    registerCommands(reg: CommandRegistry): void {
        reg.registerCommand(Cmd.switchWs, {
            execute: async (id?: string) => {
                if (typeof id === 'string') { return this.ws.switch(id); }
                const items = this.ws.reg.all().map(w => ({
                    id: w.id, label: `$(${w.icon}) ${w.label}`,
                    description: statusLabel(w.status) + (w.status === 'planned' ? ` · phase ${w.phase}` : ''),
                    detail: w.summary
                }));
                const pick = await this.quick.showQuickPick(items, { placeholder: 'Switch workspace', activeItem: items.find(i => i.id === this.ws.active.id) });
                if (pick) { await this.ws.switch(pick.id); }
            }
        });
        reg.registerCommand(Cmd.newProject, { execute: () => this.newProject() });
        reg.registerCommand(Cmd.initProject, {
            isEnabled: () => !!this.proj.state.root && this.proj.state.plain,
            execute: async () => {
                const tpl = await this.pickTemplate();
                if (!tpl) { return; }
                try {
                    await this.proj.initialize(tpl);
                    this.msg.info('MURAYON manifest created in .murayon/project.json');
                } catch (e) { this.msg.error((e as Error).message); }
            }
        });
        reg.registerCommand(Cmd.openManifest, {
            isEnabled: () => !this.proj.state.plain,
            execute: () => { const u = this.proj.manifestUri(); if (u) { open(this.opener, u); } }
        });
        reg.registerCommand(Cmd.validate, {
            execute: async () => {
                await this.proj.load();
                const s = this.proj.state;
                if (s.plain) { this.msg.info('This folder has no MURAYON manifest.'); return; }
                const e = s.issues.filter(i => i.severity === 'error').length;
                const w = s.issues.length - e;
                (e ? this.msg.error.bind(this.msg) : this.msg.info.bind(this.msg))(`Manifest: ${e} error(s), ${w} warning(s). Details in Problems.`);
            }
        });
        reg.registerCommand(Cmd.launcher, { execute: () => this.launcher.open ? this.launcher.dismiss() : this.launcher.present() });
        reg.registerCommand(Cmd.home, { execute: () => this.reveal(HOME_ID, 'main') });
        reg.registerCommand(Cmd.agents, { execute: () => this.reveal(AGENTS_ID, 'right') });
        reg.registerCommand(Cmd.build, { execute: () => this.build() });
        reg.registerCommand(Cmd.simulate, {
            isEnabled: () => false,
            execute: () => this.msg.warn('Simulation is not implemented in this build.')
        });
        for (const def of this.ws.reg.all()) {
            reg.registerCommand({ id: `murayon.workspace.${def.id}`, category: 'MURAYON', label: `Workspace: ${def.label}` },
                { execute: () => this.ws.switch(def.id) });
        }
    }

    private async reveal(id: string, area: 'main' | 'right' | 'left'): Promise<void> {
        const w = await this.widgets.getOrCreateWidget(id);
        if (!w.isAttached) { await this.shell.addWidget(w, { area }); }
        await this.shell.activateWidget(id);
    }

    private async pickTemplate(): Promise<Template | undefined> {
        const items = TEMPLATES.map(t => ({ label: t.label, description: t.workspaces.join(', '), detail: t.dirs.length ? t.dirs.join('  ') : 'Manifest only', tpl: t }));
        return (await this.quick.showQuickPick(items, { placeholder: 'Project template' }))?.tpl;
    }

    private async newProject(): Promise<void> {
        const name = await this.quick.input({
            prompt: 'Project name (becomes the folder name)', placeHolder: 'Generator-MK1',
            validateInput: async v => checkName(v)
        });
        if (!name) { return; }
        const tpl = await this.pickTemplate();
        if (!tpl) { return; }
        const parent = await this.dialogs.showOpenDialog({ title: 'Choose where to create the project', canSelectFolders: true, canSelectFiles: false, openLabel: 'Create here' });
        if (!parent) { return; }
        try {
            const root = await this.proj.create(parent, name.trim(), tpl);
            this.wss.open(root);
        } catch (e) {
            this.msg.error(`Could not create project: ${(e as Error).message}`);
        }
    }

    /** Runs the default build task; if none, lets the user pick among build tasks; if none exist, says so. */
    private async build(): Promise<void> {
        const token = this.tasks.startUserAction();
        const all = await this.tasks.getTasks(token);
        const builds = all.filter(t => t.group === 'build' || (typeof t.group === 'object' && t.group.kind === 'build'));
        const def = builds.find(t => typeof t.group === 'object' && t.group.isDefault);
        if (def || builds.length === 1) { await this.tasks.runTask(def ?? builds[0]); return; }
        if (builds.length === 0) {
            const r = await this.msg.info('No build task is configured for this folder.', 'Configure Tasks');
            if (r) { await this.cmdReg.executeCommand('task:configure'); }
            return;
        }
        const pick = await this.quick.showQuickPick(builds.map(t => ({ label: t.label, t })), { placeholder: 'Select build task' });
        if (pick) { await this.tasks.runTask(pick.t); }
    }

    @inject(CommandRegistry) protected cmdReg!: CommandRegistry;

    registerMenus(menus: MenuModelRegistry): void {
        menus.registerMenuAction(MURAYON_MENU, { commandId: Cmd.newProject.id, label: 'New MURAYON Project…', order: '0' });
        menus.registerMenuAction(CommonMenus.VIEW_VIEWS, { commandId: Cmd.home.id, label: 'MURAYON Home' });
        menus.registerMenuAction(CommonMenus.VIEW_VIEWS, { commandId: Cmd.agents.id, label: 'Agents' });
    }

    registerKeybindings(keys: KeybindingRegistry): void {
        keys.registerKeybinding({ command: Cmd.switchWs.id, keybinding: 'ctrlcmd+alt+w' });
        keys.registerKeybinding({ command: Cmd.launcher.id, keybinding: 'ctrlcmd+alt+0' });
        keys.registerKeybinding({ command: Cmd.build.id, keybinding: 'ctrlcmd+shift+b' });
        this.ws.reg.all().forEach((d, i) => {
            if (i < 9) { keys.registerKeybinding({ command: `murayon.workspace.${d.id}`, keybinding: `ctrlcmd+alt+${i + 1}` }); }
        });
    }
}

import { inject, injectable } from '@theia/core/shared/inversify';
import { CommandContribution, CommandRegistry } from '@theia/core/lib/common/command';
import { MenuContribution, MenuModelRegistry } from '@theia/core/lib/common/menu';
import { MessageService } from '@theia/core/lib/common/message-service';
import { QuickInputService } from '@theia/core/lib/common/quick-pick-service';
import URI from '@theia/core/lib/common/uri';
import { FrontendApplicationContribution } from '@theia/core/lib/browser/frontend-application-contribution';
import { KeybindingContribution, KeybindingRegistry } from '@theia/core/lib/browser/keybinding';
import { ApplicationShell } from '@theia/core/lib/browser/shell/application-shell';
import { WidgetManager } from '@theia/core/lib/browser/widget-manager';
import { CommonMenus } from '@theia/core/lib/browser/common-menus';
import { StatusBar } from '@theia/core/lib/browser/status-bar/status-bar';
import { StatusBarAlignment } from '@theia/core/lib/browser/status-bar/status-bar-types';
import { TabBarToolbarContribution, TabBarToolbarRegistry } from '@theia/core/lib/browser/shell/tab-bar-toolbar';
import { codicon, Widget } from '@theia/core/lib/browser/widgets/widget';
import { open, OpenerService } from '@theia/core/lib/browser/opener-service';
import { FileDialogService } from '@theia/filesystem/lib/browser/file-dialog/file-dialog-service';
import { WorkspaceService } from '@theia/workspace/lib/browser/workspace-service';
import { MonacoThemingService } from '@theia/monaco/lib/browser/monaco-theming-service';
import { TaskService } from '@theia/task/lib/browser/task-service';
import { EditorWidget } from '@theia/editor/lib/browser/editor-widget';
import { checkName, TEMPLATES, Template } from '../common/manifest.js';
import { Cmd } from './commands.js';
import { WsService, WS_PANEL_PREFIX } from './ws-service.js';
import { ProjectService } from './project-service.js';
import { ComputeClient } from './compute-client.js';
import { NotesService } from './notes-service.js';
import { RunService } from './run-service.js';
import { DASHBOARD_ID } from './dashboard.js';
import { TOPBAR_ID } from './topbar.js';
import { RAIL_ACTIONS_ID } from './rail-actions.js';
import { MURAYON_THEMES } from './theme.js';
import { Launcher } from './launcher.js';

/** Views Studio does not show. Closed on every start so old saved layouts get cleaned too. */
const HIDDEN = ['test-view-container', 'outline-view', 'murayon.agents', 'timeline-view', 'call-hierarchy-view-container'];
const hidden = (id: string) => HIDDEN.includes(id) || (id.startsWith(WS_PANEL_PREFIX) && !['murayon.ws.research', 'murayon.ws.compute'].includes(id));

@injectable()
export class MurayonContribution implements FrontendApplicationContribution, CommandContribution, MenuContribution,
    KeybindingContribution, TabBarToolbarContribution {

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
    @inject(RunService) protected runs!: RunService;
    @inject(NotesService) protected notes!: NotesService;
    @inject(CommandRegistry) protected cmdReg!: CommandRegistry;

    initialize(): void {
        for (const t of MURAYON_THEMES) {
            this.theming.registerParsedTheme(t);
        }
    }

    async onStart(): Promise<void> {
        await this.shell.addWidget(await this.widgets.getOrCreateWidget(TOPBAR_ID), { area: 'top' });
        // Run / quick open / project / workspaces go in the rail, right under the view icons.
        this.compute.use(5000);
        this.ws.onChange(() => this.updateStatus());
        this.proj.onChange(() => this.updateStatus());
        this.compute.onSnap(() => this.updateStatus());
        this.notes.onChange(() => this.updateStatus());
        this.updateStatus();
    }

    async onDidInitializeLayout(): Promise<void> {
        // Inside the left tab bar node, after the tab list, so the actions sit right under
        // Run & Debug. The tab bar's overflow logic only measures the tabs. Needs the shell
        // to be in the document, hence here and not in onStart.
        const actions = await this.widgets.getOrCreateWidget(RAIL_ACTIONS_ID);
        const place = (tries: number) => {
            const bar = this.shell.leftPanelHandler.tabBar.node;
            if (actions.isAttached) { return; }
            if (!bar.isConnected) { if (tries > 0) { setTimeout(() => place(tries - 1), 100); } return; }
            const row = bar.querySelector(':scope > .theia-tabBar-tab-row');
            Widget.attach(actions, bar, (row?.nextElementSibling as HTMLElement | null) ?? null);
        };
        place(50);
        for (const area of ['left', 'right', 'bottom'] as const) {
            for (const w of this.shell.getWidgets(area)) {
                if (hidden(w.id)) { w.close(); }
            }
        }
        if (await this.launcher.showAtStartup()) { this.launcher.present(); }
    }

    /** Runs only when there is no saved layout (first launch or "Reset Workbench Layout"). */
    async initializeLayout(): Promise<void> {
        const home = await this.widgets.getOrCreateWidget(DASHBOARD_ID);
        await this.shell.addWidget(home, { area: 'main' });
        await this.shell.activateWidget(DASHBOARD_ID);
    }

    private updateStatus(): void {
        const w = this.ws.active;
        if (w.id === 'code') {
            this.status.removeElement('murayon.ws');
        } else {
            this.status.setElement('murayon.ws', {
                text: w.label, alignment: StatusBarAlignment.LEFT, priority: 1000,
                tooltip: 'Workspace — click to switch', command: Cmd.launcher.id
            });
        }
        const p = this.proj.state;
        const errs = p.issues.filter(i => i.severity === 'error').length;
        if (!p.plain && errs) {
            this.status.setElement('murayon.project', {
                text: `$(error) Manifest`, alignment: StatusBarAlignment.LEFT, priority: 999,
                tooltip: `${errs} problem(s) in .murayon/project.json`, command: Cmd.openManifest.id
            });
        } else {
            this.status.removeElement('murayon.project');
        }
        if (this.notes.hasNote) {
            this.status.setElement('murayon.note', {
                text: '$(note) Note', alignment: StatusBarAlignment.LEFT, priority: 998,
                tooltip: 'This file has a note — open it', command: Cmd.note.id
            });
        } else {
            this.status.removeElement('murayon.note');
        }
        const s = this.compute.last;
        if (s) {
            const gpu = s.gpus?.[0];
            this.status.setElement('murayon.compute', {
                text: `CPU ${s.cpu.toFixed(0)}%${gpu ? ` · GPU ${gpu.util.toFixed(0)}%` : ''}`,
                alignment: StatusBarAlignment.RIGHT, priority: 200,
                tooltip: 'Open Compute', command: Cmd.switchWs.id, arguments: ['compute']
            });
        }
        // Items from earlier versions.
        this.status.removeElement('murayon.exec');
        this.status.removeElement('murayon.sim');
    }

    registerCommands(reg: CommandRegistry): void {
        reg.registerCommand(Cmd.run, { execute: () => this.runs.run() });
        reg.registerCommand(Cmd.note, {
            execute: () => this.notes.openForCurrent(),
            isVisible: (w?: Widget) => !w || (w instanceof EditorWidget && w.editor.uri.scheme === 'file' && !w.editor.uri.path.toString().includes('/notes/'))
        });
        reg.registerCommand(Cmd.log, { execute: () => this.notes.addLogEntry() });
        reg.registerCommand(Cmd.switchWs, {
            execute: async (id?: string) => {
                if (typeof id === 'string') { return this.ws.switch(id); }
                const items = this.ws.built().map(w => ({ id: w.id, label: `$(${w.icon}) ${w.label}`, detail: w.summary }));
                const pick = await this.quick.showQuickPick(items, { placeholder: 'Switch workspace' });
                if (pick) { await this.ws.switch(pick.id); }
            }
        });
        reg.registerCommand(Cmd.switchProject, { execute: () => this.switchProject() });
        reg.registerCommand(Cmd.newProject, { execute: () => this.newProject() });
        reg.registerCommand(Cmd.initProject, {
            isEnabled: () => !!this.proj.state.root && this.proj.state.plain,
            execute: async () => {
                const tpl = await this.pickTemplate();
                if (!tpl) { return; }
                try {
                    await this.proj.initialize(tpl);
                    this.msg.info('Project manifest created in .murayon/project.json');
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
                (e ? this.msg.error.bind(this.msg) : this.msg.info.bind(this.msg))(`Manifest: ${e} error(s), ${s.issues.length - e} warning(s). Details in Problems.`);
            }
        });
        reg.registerCommand(Cmd.launcher, { execute: () => this.launcher.open ? this.launcher.dismiss() : this.launcher.present() });
        reg.registerCommand(Cmd.home, {
            execute: async () => {
                const w = await this.widgets.getOrCreateWidget(DASHBOARD_ID);
                if (!w.isAttached) { await this.shell.addWidget(w, { area: 'main' }); }
                await this.shell.activateWidget(DASHBOARD_ID);
            }
        });
        reg.registerCommand(Cmd.build, { execute: () => this.build() });
        for (const def of this.ws.built()) {
            reg.registerCommand({ id: `murayon.workspace.${def.id}`, category: 'MURAYON', label: `Workspace: ${def.label}` },
                { execute: () => this.ws.switch(def.id) });
        }
    }

    registerToolbarItems(toolbar: TabBarToolbarRegistry): void {
        toolbar.registerItem({ id: 'murayon.note.toolbar', command: Cmd.note.id, icon: codicon('note'), tooltip: 'Notes for this file (side by side)', priority: -100 });
    }

    private async switchProject(): Promise<void> {
        const recent = (await this.wss.recentWorkspaces()).slice(0, 12);
        const items = [
            { label: '$(folder-opened) Open folder…', id: 'open' },
            { label: '$(new-folder) New project…', id: 'new' },
            ...recent.map(r => { const u = new URI(r); return { label: u.path.base, description: u.path.dir.fsPath(), id: r }; })
        ];
        const pick = await this.quick.showQuickPick(items, { placeholder: 'Switch project' });
        if (!pick) { return; }
        if (pick.id === 'open') { await this.cmdReg.executeCommand('workspace:openFolder'); }
        else if (pick.id === 'new') { await this.newProject(); }
        else { this.wss.open(new URI(pick.id)); }
    }

    private async pickTemplate(): Promise<Template | undefined> {
        const items = TEMPLATES.map(t => ({ label: t.label, description: t.workspaces.join(', '), detail: t.dirs.length ? t.dirs.join('  ') : 'Manifest only', tpl: t }));
        return (await this.quick.showQuickPick(items, { placeholder: 'Project template' }))?.tpl;
    }

    private async newProject(): Promise<void> {
        const name = await this.quick.input({ prompt: 'Project name (becomes the folder name)', placeHolder: 'Generator-MK1', validateInput: async v => checkName(v) });
        if (!name) { return; }
        const tpl = await this.pickTemplate();
        if (!tpl) { return; }
        const parent = await this.dialogs.showOpenDialog({ title: 'Choose where to create the project', canSelectFolders: true, canSelectFiles: false, openLabel: 'Create here' });
        if (!parent) { return; }
        try {
            this.wss.open(await this.proj.create(parent, name.trim(), tpl));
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
            const r = await this.msg.info('No build task is configured. One-click Run (Ctrl+F5) works without one.', 'Configure Tasks');
            if (r) { await this.cmdReg.executeCommand('task:configure'); }
            return;
        }
        const pick = await this.quick.showQuickPick(builds.map(t => ({ label: t.label, t })), { placeholder: 'Select build task' });
        if (pick) { await this.tasks.runTask(pick.t); }
    }

    registerMenus(menus: MenuModelRegistry): void {
        menus.registerMenuAction([...CommonMenus.FILE_NEW, '0_murayon'], { commandId: Cmd.newProject.id, label: 'New MURAYON Project…', order: '0' });
        menus.registerMenuAction(CommonMenus.VIEW_VIEWS, { commandId: Cmd.home.id, label: 'Project Overview' });
    }

    registerKeybindings(keys: KeybindingRegistry): void {
        keys.registerKeybinding({ command: Cmd.run.id, keybinding: 'ctrlcmd+f5' });
        keys.registerKeybinding({ command: Cmd.launcher.id, keybinding: 'ctrlcmd+alt+0' });
        keys.registerKeybinding({ command: Cmd.note.id, keybinding: 'ctrlcmd+alt+n' });
        keys.registerKeybinding({ command: Cmd.build.id, keybinding: 'ctrlcmd+shift+b' });
        this.ws.built().forEach((d, i) => keys.registerKeybinding({ command: `murayon.workspace.${d.id}`, keybinding: `ctrlcmd+alt+${i + 1}` }));
    }
}

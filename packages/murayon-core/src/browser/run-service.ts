import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import { Emitter } from '@theia/core/lib/common/event';
import { CommandService } from '@theia/core/lib/common/command';
import { MessageService } from '@theia/core/lib/common/message-service';
import { OS } from '@theia/core/lib/common/os';
import { PreferenceService } from '@theia/core/lib/common/preferences';
import URI from '@theia/core/lib/common/uri';
import { EditorManager } from '@theia/editor/lib/browser/editor-manager';
import { FileService } from '@theia/filesystem/lib/browser/file-service';
import { WorkspaceService } from '@theia/workspace/lib/browser/workspace-service';
import { TerminalService } from '@theia/terminal/lib/browser/base/terminal-service';
import { TerminalWidget } from '@theia/terminal/lib/browser/base/terminal-widget';
import { planRun, RunContext, RunPlan } from '../common/run.js';

export const RUN_COMMANDS_PREF = 'murayon.run.commands';

/**
 * One-click Run. Works out the target from the active file and project
 * (see common/run.ts), saves everything, and runs it in a dedicated
 * "Run" terminal that is reused between runs.
 */
@injectable()
export class RunService {
    @inject(EditorManager) protected editors!: EditorManager;
    @inject(WorkspaceService) protected wss!: WorkspaceService;
    @inject(FileService) protected files!: FileService;
    @inject(TerminalService) protected terms!: TerminalService;
    @inject(PreferenceService) protected prefs!: PreferenceService;
    @inject(MessageService) protected msg!: MessageService;
    @inject(CommandService) protected cmds!: CommandService;

    plan?: RunPlan;
    private changed = new Emitter<RunPlan | undefined>();
    readonly onChange = this.changed.event;
    private term?: TerminalWidget;
    private pending?: Promise<void>;

    @postConstruct()
    protected init(): void {
        this.editors.onCurrentEditorChanged(() => this.refresh());
        this.wss.onWorkspaceChanged(() => { this.plan = undefined; this.refresh(); });
        this.prefs.onPreferenceChanged(e => { if (e.preferenceName === RUN_COMMANDS_PREF) { this.refresh(); } });
        this.refresh();
    }

    refresh(): Promise<void> {
        // Keep the last target while a non-runnable file (a note, README) is focused.
        this.pending = this.compute().then(p => { this.plan = p ?? this.plan; this.changed.fire(this.plan); }).catch(() => undefined);
        return this.pending;
    }

    private async compute(): Promise<RunPlan | undefined> {
        return planRun(await this.context());
    }

    private async context(): Promise<RunContext> {
        const uri = this.editors.currentEditor?.editor.uri;
        const file = uri && uri.scheme === 'file' ? uri.path.fsPath() : undefined;
        const roots = await this.wss.roots;
        const rootUri = roots[0]?.resource;
        const ctx: RunContext = {
            file,
            root: rootUri?.path.fsPath(),
            rootFiles: [],
            shell: OS.backend.isWindows ? 'pwsh' : 'bash',
            custom: this.prefs.get<Record<string, string>>(RUN_COMMANDS_PREF) ?? {}
        };
        if (rootUri) {
            try {
                const stat = await this.files.resolve(rootUri);
                ctx.rootFiles = (stat.children ?? []).map(c => c.name);
            } catch { /* root vanished */ }
            if (ctx.rootFiles.includes('package.json')) {
                try {
                    const pkg = JSON.parse((await this.files.read(rootUri.resolve('package.json'))).value);
                    ctx.npmScripts = pkg.scripts ?? {};
                } catch { /* invalid package.json: ignore */ }
            }
            ctx.venvPython = await this.findVenv(rootUri);
        }
        return ctx;
    }

    private async findVenv(root: URI): Promise<string | undefined> {
        for (const dir of ['.venv', 'venv']) {
            const p = OS.backend.isWindows ? root.resolve(`${dir}/Scripts/python.exe`) : root.resolve(`${dir}/bin/python`);
            if (await this.files.exists(p)) { return p.path.fsPath(); }
        }
        return undefined;
    }

    async run(): Promise<void> {
        await this.cmds.executeCommand('core.saveAll').catch(() => undefined);
        await this.refresh();
        const plan = this.plan;
        if (!plan) {
            this.msg.info('Nothing to run here. Open a source file, or add a command for this file type under Settings → murayon.run.commands.');
            return;
        }
        if (!this.term || this.term.isDisposed) {
            this.term = await this.terms.newTerminal({
                title: 'Run',
                shellPath: OS.backend.isWindows ? 'powershell.exe' : 'bash',
                shellArgs: OS.backend.isWindows ? ['-NoLogo'] : [],
                destroyTermOnClose: true,
                useServerTitle: false
            });
            await this.term.start();
        } else {
            this.term.clearOutput();
        }
        this.terms.open(this.term, { mode: 'activate' });
        this.term.sendText(plan.command + '\r');
    }
}

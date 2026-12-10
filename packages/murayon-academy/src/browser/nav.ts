import { inject, injectable } from '@theia/core/shared/inversify';
import { ApplicationShell } from '@theia/core/lib/browser/shell/application-shell';
import { WidgetManager } from '@theia/core/lib/browser/widget-manager';
import { WindowService } from '@theia/core/lib/browser/window/window-service';
import { MessageService } from '@theia/core/lib/common/message-service';
import { FileUri } from '@theia/core/lib/common/file-uri';
import { WorkspaceService } from '@theia/workspace/lib/browser/workspace-service';
import { TutorMode } from '../common/run-protocol.js';

export const LESSON_ID = 'academy.lesson';
export const TUTOR_ID = 'academy.tutor';
export const HUB_ID = 'academy.hub';

/** Opens Academy panels; widgets resolve each other through this instead of injecting each other. */
@injectable()
export class AcademyNav {
    @inject(ApplicationShell) protected shell!: ApplicationShell;
    @inject(WidgetManager) protected widgets!: WidgetManager;
    @inject(WindowService) protected win!: WindowService;
    @inject(MessageService) readonly msg!: MessageService;
    @inject(WorkspaceService) protected wss!: WorkspaceService;

    async openLesson(lessonId: string, exId?: string): Promise<void> {
        const w = await this.widgets.getOrCreateWidget<{ load(l: string, e?: string): Promise<void> } & import('@theia/core/lib/browser/widgets/widget').Widget>(LESSON_ID);
        if (!w.isAttached) { await this.shell.addWidget(w, { area: 'left', rank: 10 }); }
        await this.shell.activateWidget(LESSON_ID);
        this.shell.resize(480, 'left');
        await w.load(lessonId, exId);
    }

    async openTutor(mode?: TutorMode, prompt?: string, context?: string): Promise<void> {
        const w = await this.widgets.getOrCreateWidget<{ start(m?: TutorMode, p?: string, c?: string): void } & import('@theia/core/lib/browser/widgets/widget').Widget>(TUTOR_ID);
        if (!w.isAttached) { await this.shell.addWidget(w, { area: 'right', rank: 10 }); }
        await this.shell.activateWidget(TUTOR_ID);
        w.start(mode, prompt, context);
    }

    async openHub(): Promise<void> {
        const w = await this.widgets.getOrCreateWidget(HUB_ID);
        if (!w.isAttached) { await this.shell.addWidget(w, { area: 'main' }); }
        await this.shell.activateWidget(HUB_ID);
    }

    /** Adds a project folder to the explorer (multi-root), without reloading the window. */
    async openFolder(dir: string): Promise<void> {
        const uri = FileUri.create(dir);
        if (!this.wss.tryGetRoots().some(r => r.resource.isEqual(uri))) { await this.wss.addRoot(uri); }
        await this.shell.revealWidget('explorer-view-container');
    }

    external(url: string): void { this.win.openNewWindow(url, { external: true }); }
}

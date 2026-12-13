import { Emitter } from '@theia/core/lib/common/event';
import { StorageService } from '@theia/core/lib/browser/storage-service';
import { ApplicationShell } from '@theia/core/lib/browser/shell/application-shell';
import { WidgetManager } from '@theia/core/lib/browser/widget-manager';
import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import { ContextKeyService } from '@theia/core/lib/browser/context-key-service';
import { BUILTIN_WS, WsDef, WsRegistry } from '../common/workspaces.js';

export const WS_PANEL_PREFIX = 'murayon.ws.';
const KEY = 'murayon.activeWorkspace';
/** Theia's file explorer view container id. The Code workspace uses the standard explorer. */
const EXPLORER_ID = 'explorer-view-container';
/** Workspaces whose UI is a main-area view instead of a side panel. */
const MAIN_VIEWS: Record<string, string> = { math: 'murayon.math' };

/**
 * Owns the workspace registry and the active workspace. Only built workspaces
 * (status other than 'planned') appear in the UI. Switching is a layout change
 * inside the same window: Code shows the file explorer, other workspaces open
 * their panel on the right.
 */
@injectable()
export class WsService {
    @inject(StorageService) protected storage!: StorageService;
    @inject(ApplicationShell) protected shell!: ApplicationShell;
    @inject(ContextKeyService) protected ctx!: ContextKeyService;
    @inject(WidgetManager) protected widgets!: WidgetManager;

    readonly reg = new WsRegistry(BUILTIN_WS);
    private cur = 'code';
    private changed = new Emitter<WsDef>();
    readonly onChange = this.changed.event;
    private key = this.ctxKey();

    @postConstruct()
    protected init(): void {
        this.storage.getData<string>(KEY).then(id => {
            const def = id ? this.reg.get(id) : undefined;
            if (def && def.status !== 'planned') {
                this.cur = def.id;
                this.key.set(def.id);
                this.changed.fire(def);
            }
        });
    }

    private ctxKey() {
        // Created lazily because ctx is injected after field initialisers run.
        let k: { set(v: string): void } | undefined;
        return { set: (v: string) => { (k ??= this.ctx.createKey<string>('murayonWorkspace', 'code')).set(v); } };
    }

    get active(): WsDef {
        return this.reg.get(this.cur)!;
    }

    /** Workspaces that are usable now, in display order. */
    built(): WsDef[] {
        return this.reg.all().filter(w => w.status !== 'planned');
    }

    register(def: WsDef): void {
        this.reg.add(def);
    }

    async switch(id: string): Promise<void> {
        const def = this.reg.get(id);
        if (!def) { throw new Error(`Unknown workspace '${id}'`); }
        if (def.status === 'planned') { return; }
        this.cur = id;
        this.key.set(id);
        await this.storage.setData(KEY, id);
        this.changed.fire(def);
        if (id === 'code') {
            await this.shell.revealWidget(EXPLORER_ID);
            return;
        }
        if (MAIN_VIEWS[id]) {
            const v = await this.widgets.getOrCreateWidget(MAIN_VIEWS[id]);
            if (!v.isAttached) { await this.shell.addWidget(v, { area: 'main' }); }
            await this.shell.activateWidget(v.id);
            return;
        }
        const w = await this.widgets.getOrCreateWidget(WS_PANEL_PREFIX.slice(0, -1), { id });
        if (!w.isAttached) { await this.shell.addWidget(w, { area: 'right' }); }
        await this.shell.activateWidget(w.id);
    }
}

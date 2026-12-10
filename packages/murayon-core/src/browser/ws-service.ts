import { Emitter } from '@theia/core/lib/common/event';
import { StorageService } from '@theia/core/lib/browser/storage-service';
import { ApplicationShell } from '@theia/core/lib/browser/shell/application-shell';
import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import { ContextKeyService } from '@theia/core/lib/browser/context-key-service';
import { BUILTIN_WS, WsDef, WsRegistry } from '../common/workspaces.js';

export const WS_PANEL_PREFIX = 'murayon.ws.';
const KEY = 'murayon.activeWorkspace';
/** Theia's file explorer view container id. The Code workspace uses the standard explorer. */
const EXPLORER_ID = 'explorer-view-container';

/**
 * Owns the workspace registry and the active workspace. Extensions can call
 * `register()` to add workspaces; switching is a layout change inside the same
 * window, never a new process.
 */
@injectable()
export class WsService {
    @inject(StorageService) protected storage!: StorageService;
    @inject(ApplicationShell) protected shell!: ApplicationShell;
    @inject(ContextKeyService) protected ctx!: ContextKeyService;

    readonly reg = new WsRegistry(BUILTIN_WS);
    private cur = 'code';
    private changed = new Emitter<WsDef>();
    readonly onChange = this.changed.event;
    private key = this.ctxKey();

    @postConstruct()
    protected init(): void {
        this.storage.getData<string>(KEY).then(id => {
            if (id && this.reg.get(id)) {
                this.cur = id;
                this.key.set(id);
                this.changed.fire(this.active);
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

    register(def: WsDef): void {
        this.reg.add(def);
    }

    panelId(id: string): string {
        return id === 'code' ? EXPLORER_ID : WS_PANEL_PREFIX + id;
    }

    async switch(id: string): Promise<void> {
        const def = this.reg.get(id);
        if (!def) { throw new Error(`Unknown workspace '${id}'`); }
        this.cur = id;
        this.key.set(id);
        await this.storage.setData(KEY, id);
        this.changed.fire(def);
        const pid = this.panelId(id);
        if (this.shell.getWidgets('left').some(w => w.id === pid)) {
            await this.shell.activateWidget(pid);
        }
    }
}

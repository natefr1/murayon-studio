import { Emitter } from '@theia/core/lib/common/event';
import { inject, injectable } from '@theia/core/shared/inversify';
import { ComputeService, ComputeSnapshot } from '../common/compute-protocol.js';

export const fmtBytes = (b: number): string => {
    const gb = b / 1024 ** 3;
    return gb >= 10 ? `${gb.toFixed(0)} GB` : `${gb.toFixed(1)} GB`;
};

/**
 * Polls the backend compute monitor. Polling stops while the window is hidden
 * so an idle Studio costs nothing.
 */
@injectable()
export class ComputeClient {
    @inject(ComputeService) protected svc!: ComputeService;

    private emitter = new Emitter<ComputeSnapshot>();
    readonly onSnap = this.emitter.event;
    last?: ComputeSnapshot;
    error?: string;
    private timer?: ReturnType<typeof setInterval>;
    private users = 0;

    /** Start polling; returns a function that releases this user's interest. */
    use(ms = 2000): () => void {
        this.users++;
        if (!this.timer) {
            this.tick();
            this.timer = setInterval(() => { if (!document.hidden) { this.tick(); } }, ms);
        }
        return () => {
            if (--this.users === 0 && this.timer) {
                clearInterval(this.timer);
                this.timer = undefined;
            }
        };
    }

    private async tick(): Promise<void> {
        try {
            this.last = await this.svc.snapshot();
            this.error = undefined;
            this.emitter.fire(this.last);
        } catch (e) {
            this.error = (e as Error).message;
        }
    }
}

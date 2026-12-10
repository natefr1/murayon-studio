import React from '@theia/core/shared/react';
import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { codicon } from '@theia/core/lib/browser/widgets/widget';
import { CommandService } from '@theia/core/lib/common/command';
import { ComputeSnapshot } from '../common/compute-protocol.js';
import { statusLabel, WsCap, WsDef } from '../common/workspaces.js';
import { ComputeClient, fmtBytes } from './compute-client.js';
import { WS_PANEL_PREFIX } from './ws-service.js';
import { Cmd } from './commands.js';

export const WsPanelOptions = Symbol('WsPanelOptions');
export interface WsPanelOptions { def: WsDef }

/**
 * Right-side panel for a built workspace. Research offers the notes actions;
 * Compute renders live host metrics.
 */
@injectable()
export class WsPanel extends ReactWidget {
    @inject(WsPanelOptions) protected opts!: WsPanelOptions;
    @inject(ComputeClient) protected compute!: ComputeClient;
    @inject(CommandService) protected cmds!: CommandService;
    private release?: () => void;

    @postConstruct()
    protected init(): void {
        const d = this.opts.def;
        this.id = WS_PANEL_PREFIX + d.id;
        this.title.label = d.label;
        this.title.caption = `${d.label} — ${statusLabel(d.status)}`;
        this.title.iconClass = codicon(d.icon);
        this.title.closable = true;
        this.addClass('mu-ws-panel');
        this.update();
    }

    protected override onAfterAttach(msg: import('@theia/core/shared/@lumino/messaging').Message): void {
        super.onAfterAttach(msg);
        if (this.opts.def.id === 'compute') {
            this.release = this.compute.use();
            this.toDispose.push(this.compute.onSnap(() => this.update()));
        }
    }

    protected override onBeforeDetach(msg: import('@theia/core/shared/@lumino/messaging').Message): void {
        this.release?.();
        this.release = undefined;
        super.onBeforeDetach(msg);
    }

    protected render(): React.ReactNode {
        const d = this.opts.def;
        return <div className='mu-ws'>
            <div className='mu-ws-head'>
                <span className={`mu-ws-icon ${codicon(d.icon)}`} />
                <span className='mu-ws-title'>{d.label}</span>
                <Pill status={d.status} />
            </div>
            <p className='mu-ws-summary'>{d.summary}</p>
            {d.id === 'compute' && <ComputeView snap={this.compute.last} err={this.compute.error} />}
            {d.id === 'research' && <div className='mu-actions'>
                <button className='mu-btn' onClick={() => this.cmds.executeCommand(Cmd.note.id)}><span className={codicon('note')} />Note for this file</button>
                <button className='mu-btn' onClick={() => this.cmds.executeCommand(Cmd.log.id)}><span className={codicon('edit')} />Add log entry</button>
                <button className='mu-btn' onClick={() => this.cmds.executeCommand(Cmd.home.id)}><span className={codicon('dashboard')} />All notes</button>
            </div>}
            <div className='mu-section-label'>Capabilities</div>
            <ul className='mu-caps'>{d.caps.map((c, i) => <Cap key={i} cap={c} />)}</ul>
            {d.status !== 'available' && <div className='mu-ws-foot'>
                {d.status === 'planned'
                    ? `Not implemented. Scheduled for roadmap phase ${d.phase}.`
                    : 'Partially implemented. Each capability above shows its own status.'}
            </div>}
        </div>;
    }
}

export const Pill = ({ status }: { status: WsDef['status'] }) =>
    <span className={`mu-pill mu-pill-${status}`}>{statusLabel(status)}</span>;

const Cap = ({ cap }: { cap: WsCap }) =>
    <li className='mu-cap'>
        <span className={`mu-dot mu-dot-${cap.status}`} title={statusLabel(cap.status)} />
        <span className='mu-cap-text'>
            {cap.name}
            {cap.note && <span className='mu-cap-note'>{cap.note}</span>}
        </span>
    </li>;

const Meter = ({ label, pct, detail }: { label: string; pct: number; detail: string }) =>
    <div className='mu-meter'>
        <div className='mu-meter-row'>
            <span>{label}</span>
            <span className='mu-num'>{detail}</span>
        </div>
        <div className='mu-meter-track'><div className='mu-meter-fill' style={{ width: `${Math.min(100, pct).toFixed(1)}%` }} /></div>
    </div>;

const ComputeView = ({ snap, err }: { snap?: ComputeSnapshot; err?: string }) => {
    if (err) { return <div className='mu-note mu-note-err'>Compute monitor error: {err}</div>; }
    if (!snap) { return <div className='mu-note'>Sampling…</div>; }
    const memPct = 100 * snap.memUsed / snap.memTotal;
    return <div className='mu-compute'>
        <div className='mu-kv'><span>Host</span><span>{snap.host}</span></div>
        <div className='mu-kv'><span>OS</span><span>{snap.platform}</span></div>
        <div className='mu-kv'><span>CPU</span><span>{snap.cpuModel} · {snap.cores} threads</span></div>
        <Meter label='CPU' pct={snap.cpu} detail={`${snap.cpu.toFixed(0)} %`} />
        <Meter label='Memory' pct={memPct} detail={`${fmtBytes(snap.memUsed)} / ${fmtBytes(snap.memTotal)}`} />
        {snap.load && <div className='mu-kv'><span>Load avg</span><span className='mu-num'>{snap.load.map(n => n.toFixed(2)).join('  ')}</span></div>}
        {snap.gpus?.length
            ? snap.gpus.map((gp, i) => <div key={i} className='mu-gpu'>
                <div className='mu-kv'><span>GPU {i}</span><span>{gp.name}</span></div>
                <Meter label='Utilization' pct={gp.util} detail={`${gp.util.toFixed(0)} %`} />
                <Meter label='VRAM' pct={100 * gp.memUsed / Math.max(1, gp.memTotal)}
                    detail={`${(gp.memUsed / 1024).toFixed(1)} / ${(gp.memTotal / 1024).toFixed(1)} GB`} />
                {gp.temp !== undefined && <div className='mu-kv'><span>Temperature</span><span className='mu-num'>{gp.temp} °C</span></div>}
            </div>)
            : <div className='mu-note'>{snap.gpuNote ?? 'No GPU reported.'}</div>}
        <div className='mu-kv mu-kv-dim'><span>Execution</span><span>Local · no remote workers configured</span></div>
    </div>;
};

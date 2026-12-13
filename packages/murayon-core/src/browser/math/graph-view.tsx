import * as React from '@theia/core/shared/react';
import { create, all } from 'mathjs';
import { freeVars } from '../../common/math/blueprint.js';
import { Card, MathStore, fmt, niceStep, uid, useStored } from './ui.js';

const m = create(all, { number: 'number' });
const COLORS = ['#9ec3d8', '#e3b27a', '#8fc79d', '#d58f9a', '#b8a3dd', '#d9d36a'];

interface Fn { id: string; expr: string; on: boolean }
interface View { cx: number; cy: number; scale: number } // scale = pixels per unit

type Compiled = { id: string; color: string; f?: (x: number, p: Record<string, number>) => number; err?: string };

function compile(fns: Fn[]): Compiled[] {
    return fns.map((fn, i) => {
        const color = COLORS[i % COLORS.length];
        if (!fn.expr.trim()) { return { id: fn.id, color }; }
        try {
            const src = fn.expr.replace(/^\s*y\s*=/, '').replace(/^\s*f\(x\)\s*=/, '');
            const c = m.compile(src);
            return { id: fn.id, color, f: (x, p) => { const v = c.evaluate({ ...p, x }); return typeof v === 'number' ? v : NaN; } };
        } catch (e) { return { id: fn.id, color, err: (e as Error).message }; }
    });
}

/** Roots on [a, b] from sign changes, refined by bisection. Discontinuities (huge jumps) are skipped. */
function roots(f: (x: number) => number, a: number, b: number, n = 800): number[] {
    const out: number[] = [];
    let px = a, py = f(a);
    for (let i = 1; i <= n; i++) {
        const x = a + (b - a) * i / n, y = f(x);
        if (Number.isFinite(py) && Number.isFinite(y) && (py === 0 || py * y < 0)) {
            let lo = px, hi = x, flo = py;
            for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2, fm = f(mid); if (flo * fm <= 0) { hi = mid; } else { lo = mid; flo = fm; } }
            const r = (lo + hi) / 2;
            if (Math.abs(f(r)) < 1e-6 * Math.max(1, Math.abs(py), Math.abs(y)) && !out.some(o => Math.abs(o - r) < (b - a) / n)) { out.push(r); }
        }
        px = x; py = y;
    }
    return out;
}

export function GraphView({ store }: { store: MathStore }): React.ReactElement {
    const [fns, setFns] = useStored<Fn[]>(store, 'graph.fns', [{ id: 'a', expr: 'a*sin(x) + b', on: true }, { id: 'b', expr: 'x^2/8 - 1', on: true }]);
    const [params, setParams] = useStored<Record<string, { v: number; min: number; max: number }>>(store, 'graph.params', {});
    const [view, setView] = useStored<View>(store, 'graph.view', { cx: 0, cy: 0, scale: 50 });
    const [hover, setHover] = React.useState<{ px: number; py: number } | undefined>();
    const canvas = React.useRef<HTMLCanvasElement>(null);
    const wrap = React.useRef<HTMLDivElement>(null);
    const [size, setSize] = React.useState({ w: 800, h: 500 });

    const compiled = React.useMemo(() => compile(fns), [fns]);
    const names = React.useMemo(() => [...new Set(fns.filter(f => f.on).flatMap(f => freeVars(f.expr.replace(/^\s*(y|f\(x\))\s*=/, ''))))].filter(n => n !== 'x'), [fns]);
    React.useEffect(() => {
        const missing = names.filter(n => !params[n]);
        if (missing.length) { setParams(p => ({ ...p, ...Object.fromEntries(missing.map(n => [n, { v: 1, min: -10, max: 10 }])) })); }
    }, [names.join(',')]);
    const pv = React.useMemo(() => Object.fromEntries(names.map(n => [n, params[n]?.v ?? 1])), [names, params]);

    React.useEffect(() => {
        const el = wrap.current; if (!el) { return; }
        const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
        ro.observe(el); return () => ro.disconnect();
    }, []);

    const toPx = (x: number, y: number) => [size.w / 2 + (x - view.cx) * view.scale, size.h / 2 - (y - view.cy) * view.scale];
    const toX = (px: number) => view.cx + (px - size.w / 2) / view.scale;
    const toY = (py: number) => view.cy - (py - size.h / 2) / view.scale;

    React.useEffect(() => {
        const c = canvas.current; if (!c) { return; }
        const dpr = window.devicePixelRatio || 1;
        c.width = size.w * dpr; c.height = size.h * dpr;
        const g = c.getContext('2d')!; g.setTransform(dpr, 0, 0, dpr, 0, 0);
        const cs = getComputedStyle(c);
        const fg = cs.getPropertyValue('--mx-grid').trim() || 'rgba(127,127,127,.15)';
        const axis = cs.getPropertyValue('--mx-axis').trim() || 'rgba(127,127,127,.5)';
        const text = cs.getPropertyValue('--mx-text').trim() || '#999';
        g.clearRect(0, 0, size.w, size.h);
        const step = niceStep(80 / view.scale);
        g.lineWidth = 1; g.font = '10.5px ' + (cs.getPropertyValue('--mu-mono') || 'monospace'); g.fillStyle = text;
        const [ox, oy] = toPx(0, 0);
        for (let x = Math.ceil(toX(0) / step) * step; x <= toX(size.w); x += step) {
            const [px] = toPx(x, 0); g.strokeStyle = fg; g.beginPath(); g.moveTo(px, 0); g.lineTo(px, size.h); g.stroke();
            if (Math.abs(x) > step / 2) { g.fillText(fmt(x, 4), px + 3, Math.min(size.h - 4, Math.max(12, oy + 12))); }
        }
        for (let y = Math.ceil(toY(size.h) / step) * step; y <= toY(0); y += step) {
            const [, py] = toPx(0, y); g.strokeStyle = fg; g.beginPath(); g.moveTo(0, py); g.lineTo(size.w, py); g.stroke();
            if (Math.abs(y) > step / 2) { g.fillText(fmt(y, 4), Math.min(size.w - 40, Math.max(4, ox + 4)), py - 3); }
        }
        g.strokeStyle = axis; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(0, oy); g.lineTo(size.w, oy); g.moveTo(ox, 0); g.lineTo(ox, size.h); g.stroke();
        compiled.forEach((fn, i) => {
            if (!fn.f || !fns[i].on) { return; }
            g.strokeStyle = fn.color; g.lineWidth = 2; g.beginPath();
            let pen = false, prev = NaN;
            for (let px = 0; px <= size.w; px += 1) {
                let y: number; try { y = fn.f(toX(px), pv); } catch { y = NaN; }
                const [, py] = toPx(0, y);
                const jump = Number.isFinite(prev) && Math.abs(py - prev) > size.h * 2;
                if (!Number.isFinite(y) || jump) { pen = false; prev = NaN; if (!jump) { continue; } }
                if (pen) { g.lineTo(px, py); } else { g.moveTo(px, py); pen = true; }
                prev = py;
            }
            g.stroke();
        });
        if (hover) {
            const x = toX(hover.px);
            g.strokeStyle = axis; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(hover.px, 0); g.lineTo(hover.px, size.h); g.stroke(); g.setLineDash([]);
            compiled.forEach((fn, i) => {
                if (!fn.f || !fns[i].on) { return; }
                const y = fn.f(x, pv); if (!Number.isFinite(y)) { return; }
                const [, py] = toPx(x, y);
                g.fillStyle = fn.color; g.beginPath(); g.arc(hover.px, py, 3.5, 0, Math.PI * 2); g.fill();
            });
        }
    }, [compiled, fns, pv, view, size, hover]);

    const drag = React.useRef<{ x: number; y: number; cx: number; cy: number } | undefined>(undefined);
    const xRange: [number, number] = [toX(0), toX(size.w)];
    const keyPoints = React.useMemo(() => compiled.map((fn, i) => {
        if (!fn.f || !fns[i].on) { return { id: fn.id, roots: [] as number[], y0: NaN }; }
        const f = (x: number) => { try { return fn.f!(x, pv); } catch { return NaN; } };
        return { id: fn.id, roots: roots(f, xRange[0], xRange[1]).slice(0, 8), y0: f(0) };
    }), [compiled, fns, pv, xRange[0], xRange[1]]);
    const hx = hover ? toX(hover.px) : undefined;

    return <div className='mx-graph'>
        <aside className='mx-graph-side'>
            <Card title='Functions of x' sub='Letters other than x become sliders.'>
                {fns.map((fn, i) => <div key={fn.id} className='mx-fn'>
                    <button className='mx-swatch' style={{ background: fn.on ? COLORS[i % COLORS.length] : 'transparent', borderColor: COLORS[i % COLORS.length] }}
                        title={fn.on ? 'Hide' : 'Show'} onClick={() => setFns(fns.map(f => f.id === fn.id ? { ...f, on: !f.on } : f))} />
                    <input value={fn.expr} spellCheck={false} placeholder='e.g. x^3 - 2x' onChange={e => setFns(fns.map(f => f.id === fn.id ? { ...f, expr: e.target.value } : f))} />
                    <button className='mx-x' title='Remove' onClick={() => setFns(fns.filter(f => f.id !== fn.id))}>×</button>
                    {compiled[i]?.err && <div className='mx-fn-err'>{compiled[i].err}</div>}
                </div>)}
                <button className='mx-btn' onClick={() => setFns([...fns, { id: uid(), expr: '', on: true }])}>Add function</button>
            </Card>
            {names.length > 0 && <Card title='Parameters'>
                {names.map(n => { const p = params[n] ?? { v: 1, min: -10, max: 10 }; return <div key={n} className='mx-param'>
                    <div className='mx-row'><code>{n} = {fmt(p.v, 4)}</code>
                        <span className='mx-range'>
                            <input value={p.min} onChange={e => setParams({ ...params, [n]: { ...p, min: Number(e.target.value) || 0 } })} />…
                            <input value={p.max} onChange={e => setParams({ ...params, [n]: { ...p, max: Number(e.target.value) || 0 } })} />
                        </span></div>
                    <input type='range' min={p.min} max={p.max} step={(p.max - p.min) / 400 || 0.01} value={p.v} onChange={e => setParams({ ...params, [n]: { ...p, v: Number(e.target.value) } })} />
                </div>; })}
            </Card>}
            <Card title='Key points' sub='Found numerically in the visible range.'>
                {keyPoints.map((k, i) => fns[i]?.on && compiled[i]?.f ? <div key={k.id} className='mx-kp'>
                    <span className='mx-dot' style={{ background: COLORS[i % COLORS.length] }} />
                    <span>y-intercept <code>{fmt(k.y0, 6)}</code>{k.roots.length ? <> · roots {k.roots.map(r => <code key={r}>{fmt(r, 6)}</code>)}</> : ' · no roots visible'}</span>
                </div> : null)}
            </Card>
        </aside>
        <div className='mx-graph-canvas' ref={wrap}
            onPointerDown={e => { (e.target as HTMLElement).setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, cx: view.cx, cy: view.cy }; }}
            onPointerMove={e => {
                const r = wrap.current!.getBoundingClientRect();
                setHover({ px: e.clientX - r.left, py: e.clientY - r.top });
                if (drag.current) { setView({ ...view, cx: drag.current.cx - (e.clientX - drag.current.x) / view.scale, cy: drag.current.cy + (e.clientY - drag.current.y) / view.scale }); }
            }}
            onPointerUp={() => { drag.current = undefined; }}
            onPointerLeave={() => setHover(undefined)}
            onWheel={e => {
                const r = wrap.current!.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
                const k = Math.exp(-e.deltaY * 0.0015), scale = Math.min(1e6, Math.max(1e-4, view.scale * k));
                const x = toX(px), y = toY(py);
                setView({ scale, cx: x - (px - size.w / 2) / scale, cy: y + (py - size.h / 2) / scale });
            }}>
            <canvas ref={canvas} style={{ width: size.w, height: size.h }} />
            {hx !== undefined && <div className='mx-trace'>
                <div><code>x = {fmt(hx, 6)}</code></div>
                {compiled.map((fn, i) => fn.f && fns[i].on ? <div key={fn.id} style={{ color: fn.color }}><code>{fns[i].expr || '…'} = {fmt(fn.f(hx, pv), 6)}</code></div> : null)}
            </div>}
            <div className='mx-graph-tools'>
                <button className='mx-btn' onClick={() => setView({ ...view, scale: view.scale * 1.25 })} title='Zoom in'>+</button>
                <button className='mx-btn' onClick={() => setView({ ...view, scale: view.scale / 1.25 })} title='Zoom out'>−</button>
                <button className='mx-btn' onClick={() => setView({ cx: 0, cy: 0, scale: 50 })} title='Reset view'>Reset</button>
            </div>
            <div className='mx-graph-note'>Drag to pan · scroll to zoom · angles in radians</div>
        </div>
    </div>;
}

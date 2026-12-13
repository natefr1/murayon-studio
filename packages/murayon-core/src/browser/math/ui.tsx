import * as React from '@theia/core/shared/react';
import katex from 'katex';

/** Persistent key/value state for the Mathematics app (saved through Theia's StorageService). */
export interface MathStore {
    get<T>(key: string, def: T): T;
    set(key: string, value: unknown): void;
}

export function useStored<T>(store: MathStore, key: string, def: T): [T, (v: T | ((p: T) => T)) => void] {
    const [v, setV] = React.useState<T>(() => store.get(key, def));
    const set = React.useCallback((n: T | ((p: T) => T)) => {
        setV(prev => {
            const next = typeof n === 'function' ? (n as (p: T) => T)(prev) : n;
            store.set(key, next);
            return next;
        });
    }, [store, key]);
    return [v, set];
}

export function Tex({ tex, block }: { tex: string; block?: boolean }): React.ReactElement {
    const html = React.useMemo(() => {
        try { return katex.renderToString(tex, { throwOnError: false, displayMode: !!block, output: 'html' }); } catch { return tex; }
    }, [tex, block]);
    return <span className={block ? 'mx-tex mx-tex-block' : 'mx-tex'} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Card({ title, sub, children, actions, className }: { title?: string; sub?: string; children: React.ReactNode; actions?: React.ReactNode; className?: string }): React.ReactElement {
    return <section className={'mx-card ' + (className ?? '')}>
        {(title || actions) && <header className='mx-card-head'>
            <div>{title && <h3>{title}</h3>}{sub && <p>{sub}</p>}</div>
            {actions && <div className='mx-card-actions'>{actions}</div>}
        </header>}
        {children}
    </section>;
}

/** Numeric input that keeps what you type while you type it. */
export function Num({ label, value, onChange, step, unit, min, max, hint }: {
    label: string; value: number; onChange(v: number): void; step?: number; unit?: string; min?: number; max?: number; hint?: string;
}): React.ReactElement {
    const [text, setText] = React.useState(String(value));
    React.useEffect(() => { if (Number(text) !== value) { setText(String(value)); } }, [value]);
    const bad = text.trim() === '' || !Number.isFinite(Number(text)) || (min !== undefined && Number(text) < min) || (max !== undefined && Number(text) > max);
    return <label className={'mx-field' + (bad ? ' mx-bad' : '')} title={hint}>
        <span className='mx-field-label'>{label}</span>
        <span className='mx-field-box'>
            <input type='text' inputMode='decimal' value={text} step={step} spellCheck={false}
                onChange={e => { setText(e.target.value); const n = Number(e.target.value); if (e.target.value.trim() !== '' && Number.isFinite(n)) { onChange(n); } }} />
            {unit && <em>{unit}</em>}
        </span>
    </label>;
}

export function Select<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange(v: T): void }): React.ReactElement {
    return <label className='mx-field'>
        <span className='mx-field-label'>{label}</span>
        <span className='mx-field-box'>
            <select value={value} onChange={e => onChange(e.target.value as T)}>
                {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
        </span>
    </label>;
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange(v: T): void }): React.ReactElement {
    return <div className='mx-seg' role='tablist'>
        {options.map(o => <button key={o.value} role='tab' aria-selected={o.value === value} className={o.value === value ? 'mx-on' : ''} onClick={() => onChange(o.value)}>{o.label}</button>)}
    </div>;
}

export function Stat({ label, value, tone, sub }: { label: string; value: string; tone?: 'good' | 'bad' | 'acc'; sub?: string }): React.ReactElement {
    return <div className={'mx-stat' + (tone ? ' mx-' + tone : '')}>
        <span className='mx-stat-label'>{label}</span>
        <span className='mx-stat-value'>{value}</span>
        {sub && <span className='mx-stat-sub'>{sub}</span>}
    </div>;
}

export function Assumptions({ items }: { items: string[] }): React.ReactElement {
    return <details className='mx-assume'>
        <summary>Assumptions</summary>
        <ul>{items.map((a, i) => <li key={i}>{a}</li>)}</ul>
    </details>;
}

export const fmt = (v: number, d = 6): string => {
    if (!Number.isFinite(v)) { return v > 0 ? '∞' : v < 0 ? '−∞' : '—'; }
    if (v !== 0 && (Math.abs(v) >= 1e12 || Math.abs(v) < 1e-6)) { return v.toExponential(Math.min(d, 6) - 1).replace('-', '−'); }
    const s = Number(v.toPrecision(d)).toLocaleString('en-US', { maximumFractionDigits: 10 });
    return s.replace('-', '−');
};

// ---------- Small SVG charts ----------

interface Series { pts: [number, number][]; cls?: string }
interface Area { upper: [number, number][]; lower: [number, number][]; cls?: string }

export function LineChart({ series = [], areas = [], bars, height = 220, xLabel, yLabel, xFmt = fmt, yFmt = fmt, marks = [] }: {
    series?: Series[]; areas?: Area[]; bars?: { x0: number; x1: number; y: number; cls?: string }[]; height?: number;
    xLabel?: string; yLabel?: string; xFmt?: (v: number) => string; yFmt?: (v: number) => string; marks?: { x?: number; y?: number; label: string }[];
}): React.ReactElement {
    const W = 640, H = height, L = 56, R = 12, T = 10, B = 30;
    const xs: number[] = [], ys: number[] = [];
    for (const s of series) { for (const [x, y] of s.pts) { if (Number.isFinite(x) && Number.isFinite(y)) { xs.push(x); ys.push(y); } } }
    for (const a of areas) { for (const [x, y] of [...a.upper, ...a.lower]) { if (Number.isFinite(y)) { xs.push(x); ys.push(y); } } }
    for (const b of bars ?? []) { xs.push(b.x0, b.x1); ys.push(0, b.y); }
    for (const m of marks) { if (m.y !== undefined) { ys.push(m.y); } }
    if (!xs.length) { return <div className='mx-empty' style={{ height }}>Nothing to plot.</div>; }
    let x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    if (x0 === x1) { x0 -= 1; x1 += 1; }
    if (y0 === y1) { y0 -= 1; y1 += 1; }
    const pad = (y1 - y0) * 0.06; y0 -= bars ? 0 : pad; y1 += pad;
    const sx = (x: number) => L + (x - x0) / (x1 - x0) * (W - L - R);
    const sy = (y: number) => T + (1 - (y - y0) / (y1 - y0)) * (H - T - B);
    const ticks = (a: number, b: number, n: number) => {
        const step = niceStep((b - a) / n); const out: number[] = [];
        for (let v = Math.ceil(a / step) * step; v <= b + 1e-9 * step; v += step) { out.push(Math.abs(v) < step * 1e-9 ? 0 : v); }
        return out;
    };
    const path = (pts: [number, number][]) => pts.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y)).map(([x, y], i) => `${i ? 'L' : 'M'}${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join('');
    return <svg className='mx-chart' viewBox={`0 0 ${W} ${H}`} preserveAspectRatio='none' style={{ height }}>
        {ticks(y0, y1, 4).map(v => <g key={'y' + v}><line className='mx-grid' x1={L} x2={W - R} y1={sy(v)} y2={sy(v)} /><text className='mx-tick' x={L - 6} y={sy(v) + 3} textAnchor='end'>{yFmt(v)}</text></g>)}
        {ticks(x0, x1, 6).map(v => <text key={'x' + v} className='mx-tick' x={sx(v)} y={H - 10} textAnchor='middle'>{xFmt(v)}</text>)}
        {(bars ?? []).map((b, i) => <rect key={i} className={'mx-bar ' + (b.cls ?? '')} x={sx(b.x0) + 0.5} width={Math.max(0.5, sx(b.x1) - sx(b.x0) - 1)} y={sy(b.y)} height={Math.max(0, sy(0) - sy(b.y))} />)}
        {areas.map((a, i) => <path key={i} className={'mx-area ' + (a.cls ?? '')} d={path(a.upper) + path([...a.lower].reverse()).replace(/^M/, 'L') + 'Z'} />)}
        {series.map((s, i) => <path key={i} className={'mx-line ' + (s.cls ?? '')} d={path(s.pts)} />)}
        {marks.map((m, i) => m.x !== undefined
            ? <g key={i}><line className='mx-mark' x1={sx(m.x)} x2={sx(m.x)} y1={T} y2={H - B} /><text className='mx-tick mx-mark-t' x={sx(m.x) + 4} y={T + 10}>{m.label}</text></g>
            : <g key={i}><line className='mx-mark' x1={L} x2={W - R} y1={sy(m.y!)} y2={sy(m.y!)} /><text className='mx-tick mx-mark-t' x={W - R - 4} y={sy(m.y!) - 4} textAnchor='end'>{m.label}</text></g>)}
        {xLabel && <text className='mx-axis' x={W - R} y={H - 22} textAnchor='end'>{xLabel}</text>}
        {yLabel && <text className='mx-axis' x={L + 4} y={T + 10}>{yLabel}</text>}
    </svg>;
}

export function niceStep(raw: number): number {
    if (!(raw > 0) || !Number.isFinite(raw)) { return 1; }
    const p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
}

export const uid = (): string => Math.random().toString(36).slice(2, 10);

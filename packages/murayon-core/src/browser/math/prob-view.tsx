import * as React from '@theia/core/shared/react';
import { DISTS, nCr, nPr, probLossStreak } from '../../common/math/prob.js';
import { monteCarlo, runAsync, evaluation, multiAccount, describeModel, McResult, EvalResult, TradeModel, EvalRules } from '../../common/math/sim.js';
import { parsePnl, money, pct } from '../../common/math/finance.js';
import { Assumptions, Card, LineChart, MathStore, Num, Seg, Select, Stat, fmt, useStored } from './ui.js';

type Tab = 'dist' | 'count' | 'streak' | 'mc' | 'eval';

export function ProbView({ store }: { store: MathStore }): React.ReactElement {
    const [tab, setTab] = useStored<Tab>(store, 'prob.tab', 'dist');
    return <div className='mx-page'>
        <Seg<Tab> value={tab} onChange={setTab} options={[
            { value: 'dist', label: 'Distributions' }, { value: 'count', label: 'Counting' }, { value: 'streak', label: 'Streaks' },
            { value: 'mc', label: 'Monte Carlo' }, { value: 'eval', label: 'Evaluation simulator' }]} />
        {tab === 'dist' && <Dist store={store} />}
        {tab === 'count' && <Count store={store} />}
        {tab === 'streak' && <Streak store={store} />}
        {tab === 'mc' && <Mc store={store} />}
        {tab === 'eval' && <Eval store={store} />}
    </div>;
}

function Dist({ store }: { store: MathStore }): React.ReactElement {
    const [id, setId] = useStored(store, 'prob.dist', 'normal');
    const [params, setParams] = useStored<Record<string, Record<string, number>>>(store, 'prob.params', {});
    const [q, setQ] = useStored(store, 'prob.q', { a: -1, b: 1 });
    const d = DISTS.find(x => x.id === id) ?? DISTS[0];
    const p = Object.fromEntries(d.params.map(x => [x.id, params[d.id]?.[x.id] ?? x.def]));
    const bad = d.params.find(x => (x.min !== undefined && p[x.id] < x.min) || (x.int && !Number.isInteger(p[x.id])) || (d.id === 'binomial' && x.id === 'p' && p.p > 1) || (d.id === 'geometric' && p.p > 1));
    const [lo, hi] = bad ? [0, 1] : d.range(p);
    const pts: [number, number][] = [];
    const bars: { x0: number; x1: number; y: number; cls?: string }[] = [];
    if (!bad) {
        if (d.discrete) {
            for (let k = Math.ceil(lo); k <= Math.floor(hi); k++) { bars.push({ x0: k - 0.45, x1: k + 0.45, y: d.pdf(k, p), cls: k >= q.a && k <= q.b ? 'mx-acc' : '' }); }
        } else {
            for (let i = 0; i <= 300; i++) { const x = lo + (hi - lo) * i / 300; pts.push([x, d.pdf(x, p)]); }
        }
    }
    const shade = !bad && !d.discrete ? pts.filter(([x]) => x >= q.a && x <= q.b) : [];
    const between = bad ? NaN : d.discrete ? d.cdf(Math.floor(q.b), p) - d.cdf(Math.ceil(q.a) - 1, p) : d.cdf(q.b, p) - d.cdf(q.a, p);
    return <div className='mx-split'>
        <Card title='Distribution'>
            <Select label='Family' value={d.id} options={DISTS.map(x => ({ value: x.id, label: x.name }))} onChange={setId} />
            <p className='mx-small mx-dim'>{d.note}</p>
            <div className='mx-grid2'>{d.params.map(x => <Num key={x.id} label={x.label} value={p[x.id]} min={x.min} onChange={v => setParams({ ...params, [d.id]: { ...p, [x.id]: v } })} />)}</div>
            <div className='mx-grid2'>
                <Num label={d.discrete ? 'From k' : 'From a'} value={q.a} onChange={a => setQ({ ...q, a })} />
                <Num label={d.discrete ? 'To k' : 'To b'} value={q.b} onChange={b => setQ({ ...q, b })} />
            </div>
            {bad && <p className='mx-err'>Invalid value for {bad.label}.</p>}
        </Card>
        <div className='mx-col'>
            <Card title={d.discrete ? 'Probability mass' : 'Density'}>
                <LineChart height={220} series={d.discrete ? [] : [{ pts, cls: 'mx-acc' }]} bars={d.discrete ? bars : undefined}
                    areas={shade.length ? [{ upper: shade, lower: shade.map(([x]) => [x, 0] as [number, number]), cls: 'mx-acc' }] : []} />
            </Card>
            <Card>
                <div className='mx-stats'>
                    <Stat label={d.discrete ? `P(${q.a} ≤ X ≤ ${q.b})` : `P(${q.a} ≤ X ≤ ${q.b})`} value={fmt(between, 8)} tone='acc' />
                    <Stat label={`P(X ≤ ${q.b})`} value={bad ? '—' : fmt(d.cdf(q.b, p), 8)} />
                    <Stat label={`P(X > ${q.b})`} value={bad ? '—' : fmt(1 - d.cdf(q.b, p), 8)} />
                    <Stat label='Mean' value={bad ? '—' : fmt(d.mean(p), 8)} />
                    <Stat label='Variance' value={bad ? '—' : fmt(d.variance(p), 8)} />
                    <Stat label='Std dev' value={bad ? '—' : fmt(Math.sqrt(d.variance(p)), 8)} />
                </div>
            </Card>
        </div>
    </div>;
}

function Count({ store }: { store: MathStore }): React.ReactElement {
    const [s, set] = useStored(store, 'prob.count', { n: 52, k: 5 });
    const ok = Number.isInteger(s.n) && Number.isInteger(s.k) && s.n >= 0 && s.k >= 0 && s.k <= s.n && s.n <= 5000;
    const big = (b: bigint) => { const t = b.toString(); return t.length > 24 ? `${t.slice(0, 1)}.${t.slice(1, 7)}e${t.length - 1} (${t.length} digits)` : BigInt(t).toLocaleString('en-US'); };
    let fact = 1n; if (ok) { for (let i = 2n; i <= BigInt(s.n); i++) { fact *= i; } }
    return <Card title='Combinatorics' sub='Exact integer arithmetic.'>
        <div className='mx-grid2'>
            <Num label='n (items)' value={s.n} min={0} onChange={n => set({ ...s, n })} />
            <Num label='k (chosen)' value={s.k} min={0} onChange={k => set({ ...s, k })} />
        </div>
        {ok ? <div className='mx-stats'>
            <Stat label='Combinations C(n, k)' value={big(nCr(s.n, s.k))} tone='acc' sub='order does not matter' />
            <Stat label='Permutations P(n, k)' value={big(nPr(s.n, s.k))} sub='order matters' />
            <Stat label='n!' value={big(fact)} />
            <Stat label='With repetition C(n+k−1, k)' value={big(nCr(s.n + s.k - 1, s.k))} />
            <Stat label='1 in …' value={big(nCr(s.n, s.k))} sub='chance of one specific combination' />
        </div> : <p className='mx-err'>Use whole numbers with 0 ≤ k ≤ n ≤ 5000.</p>}
    </Card>;
}

function Streak({ store }: { store: MathStore }): React.ReactElement {
    const [s, set] = useStored(store, 'prob.streak', { n: 200, len: 6, win: 55 });
    const q = 1 - s.win / 100;
    const ok = s.n >= 1 && s.len >= 1 && s.n <= 100000 && s.len <= 1000 && q >= 0 && q <= 1;
    const p = ok ? probLossStreak(Math.round(s.n), Math.round(s.len), q) : NaN;
    const curve = ok ? Array.from({ length: Math.min(20, Math.round(s.n)) }, (_, i): [number, number] => [i + 1, probLossStreak(Math.round(s.n), i + 1, q)]) : [];
    return <div className='mx-split'>
        <Card title='Losing streaks' sub='Exact probability, not a simulation.'>
            <div className='mx-grid2'>
                <Num label='Trades' value={s.n} min={1} onChange={n => set({ ...s, n })} />
                <Num label='Win rate' unit='%' value={s.win} min={0} max={100} onChange={win => set({ ...s, win })} />
                <Num label='Streak length' value={s.len} min={1} onChange={len => set({ ...s, len })} />
            </div>
            <div className='mx-stats'>
                <Stat label={`P(≥ ${s.len} losses in a row)`} value={ok ? pct(p, 2) : '—'} tone='acc' />
                <Stat label='Single run, from any trade' value={ok ? pct(q ** s.len, 4) : '—'} sub='the naïve qᴸ figure' />
            </div>
            <Assumptions items={['Trades are independent with a constant win rate.']} />
        </Card>
        <Card title='By streak length' sub={`Chance of at least one losing run of each length in ${s.n} trades.`}>
            <LineChart height={220} xLabel='streak length' xFmt={v => Number.isInteger(v) ? String(v) : ''} bars={curve.map(([x, y]) => ({ x0: x - 0.4, x1: x + 0.4, y, cls: x === s.len ? 'mx-acc' : '' }))} yFmt={v => (v * 100).toFixed(0) + '%'} />
        </Card>
    </div>;
}

interface ModelState { kind: 'fixed' | 'normal' | 'bootstrap'; p: number; w: number; l: number; mean: number; sd: number; sample: string; cost: number }

function ModelFields({ m, set }: { m: ModelState; set(m: ModelState): void }): React.ReactElement {
    return <>
        <div className='mx-row'><span className='mx-dim'>Trade model</span><Seg value={m.kind} options={[{ value: 'fixed', label: 'Win / loss' }, { value: 'normal', label: 'Normal' }, { value: 'bootstrap', label: 'My trades' }]} onChange={kind => set({ ...m, kind })} /></div>
        <div className='mx-grid2'>
            {m.kind === 'fixed' && <>
                <Num label='Win rate' unit='%' value={m.p} min={0} max={100} onChange={p => set({ ...m, p })} />
                <Num label='Avg win' unit='$' value={m.w} onChange={w => set({ ...m, w })} />
                <Num label='Avg loss' unit='$' value={m.l} onChange={l => set({ ...m, l })} />
            </>}
            {m.kind === 'normal' && <>
                <Num label='Mean P&L / trade' unit='$' value={m.mean} onChange={mean => set({ ...m, mean })} />
                <Num label='Std dev / trade' unit='$' value={m.sd} min={0} onChange={sd => set({ ...m, sd })} />
            </>}
            <Num label='Cost / trade' unit='$' value={m.cost} min={0} onChange={cost => set({ ...m, cost })} />
        </div>
        {m.kind === 'bootstrap' && <textarea className='mx-text mx-text-s' value={m.sample} spellCheck={false} placeholder='Paste past trade P&L, one per line' onChange={e => set({ ...m, sample: e.target.value })} />}
    </>;
}

function toModel(m: ModelState): TradeModel | string {
    if (m.kind === 'fixed') { return m.p < 0 || m.p > 100 ? 'Win rate must be 0–100%.' : { kind: 'fixed', winRate: m.p / 100, win: m.w, loss: m.l, cost: m.cost }; }
    if (m.kind === 'normal') { return m.sd < 0 ? 'Std dev must be ≥ 0.' : { kind: 'normal', mean: m.mean, sd: m.sd, cost: m.cost }; }
    const s = parsePnl(m.sample);
    return s.length < 5 ? 'Paste at least 5 trades.' : { kind: 'bootstrap', sample: s, cost: m.cost };
}

const DEFAULT_MODEL: ModelState = { kind: 'fixed', p: 55, w: 300, l: 200, mean: 50, sd: 250, sample: '', cost: 4 };

function useRunner<T>(): [T | undefined, number, boolean, (make: () => { step(n: number): boolean; result(): T; progress: number }) => void] {
    const [res, setRes] = React.useState<T>();
    const [prog, setProg] = React.useState(0);
    const [busy, setBusy] = React.useState(false);
    const run = React.useCallback((make: () => { step(n: number): boolean; result(): T; progress: number }) => {
        setBusy(true); setProg(0);
        runAsync(make(), setProg, 400).then(r => { setRes(r); setBusy(false); }, () => setBusy(false));
    }, []);
    return [res, prog, busy, run];
}

function Mc({ store }: { store: MathStore }): React.ReactElement {
    const [m, setM] = useStored<ModelState>(store, 'prob.mc.model', DEFAULT_MODEL);
    const [s, set] = useStored(store, 'prob.mc', { start: 50000, trades: 200, paths: 10000, ruin: 47500, target: 56000, seed: 1 });
    const [r, prog, busy, run] = useRunner<McResult>();
    const model = toModel(m);
    const go = () => typeof model !== 'string' && run(() => monteCarlo({ model, start: s.start, trades: Math.round(s.trades), paths: Math.round(s.paths), seed: Math.round(s.seed), ruin: s.ruin, target: s.target || undefined }));
    return <div className='mx-split'>
        <Card title='Simulation' sub='Seeded: the same inputs and seed always give the same result.'>
            <ModelFields m={m} set={setM} />
            <div className='mx-grid2'>
                <Num label='Starting balance' unit='$' value={s.start} onChange={start => set({ ...s, start })} />
                <Num label='Trades per path' value={s.trades} min={1} onChange={trades => set({ ...s, trades })} />
                <Num label='Paths' value={s.paths} min={1} max={200000} onChange={paths => set({ ...s, paths })} />
                <Num label='Ruin at or below' unit='$' value={s.ruin} onChange={ruin => set({ ...s, ruin })} />
                <Num label='Target (0 = none)' unit='$' value={s.target} onChange={target => set({ ...s, target })} />
                <Num label='Seed' value={s.seed} onChange={seed => set({ ...s, seed })} />
            </div>
            {typeof model === 'string' ? <p className='mx-err'>{model}</p>
                : <button className='mx-btn mx-primary' disabled={busy} onClick={go}>{busy ? `Running… ${Math.round(prog * 100)}%` : 'Run simulation'}</button>}
        </Card>
        <div className='mx-col'>
            {r ? <>
                <Card title='Equity paths' sub={`${r.paths.toLocaleString()} paths · ${r.ms} ms · seed ${r.seed}`}>
                    <LineChart height={240} xLabel='trade'
                        areas={[{ upper: r.bands.map(b => [b.step, b.p95]), lower: r.bands.map(b => [b.step, b.p5]), cls: 'mx-band1' },
                            { upper: r.bands.map(b => [b.step, b.p75]), lower: r.bands.map(b => [b.step, b.p25]), cls: 'mx-band2' }]}
                        series={[...r.samples.slice(0, 6).map(p => ({ pts: p.map((y, i): [number, number] => [i, y]), cls: 'mx-sample' })), { pts: r.bands.map(b => [b.step, b.p50]), cls: 'mx-acc' }]}
                        marks={[{ y: s.ruin, label: 'ruin' }]} yFmt={v => '$' + fmt(v, 3)} />
                    <p className='mx-small mx-dim'>Bands: 5–95% and 25–75% of paths. Line: median.</p>
                </Card>
                <Card title='Outcomes'>
                    <div className='mx-stats'>
                        <Stat label='Median end' value={money(r.median, 0)} tone='acc' />
                        <Stat label='5th – 95th pct' value={`${money(r.pct.p5, 0)} … ${money(r.pct.p95, 0)}`} />
                        <Stat label='P(end below start)' value={pct(r.pLoss, 1)} />
                        <Stat label='P(ruin)' value={pct(r.pRuin, 2)} tone={r.pRuin > 0.05 ? 'bad' : undefined} />
                        {r.pTarget !== undefined && <Stat label='P(hit target)' value={pct(r.pTarget, 1)} tone='good' />}
                        <Stat label='Max drawdown' value={`${money(r.mddMedian, 0)} median`} sub={`95th pct ${money(r.mddP95, 0)}`} />
                        <Stat label='Longest losing run' value={`${r.streakMedian} median`} sub={`95th pct ${r.streakP95}`} />
                    </div>
                </Card>
                <Card title='Ending balance'><LineChart height={160} bars={r.hist.map(h => ({ x0: h.x0, x1: h.x1, y: h.n / r.paths }))} xFmt={v => '$' + fmt(v, 3)} yFmt={v => (v * 100).toFixed(1) + '%'} /></Card>
                <Assumptions items={[typeof model !== 'string' ? describeModel(model) : '', 'A path stops trading once it reaches the ruin level.', 'Results are estimates; their precision improves with more paths.']} />
            </> : <Card title='Outcomes'><p className='mx-dim'>Set the model and run the simulation.</p></Card>}
        </div>
    </div>;
}

function Eval({ store }: { store: MathStore }): React.ReactElement {
    const [m, setM] = useStored<ModelState>(store, 'prob.ev.model', DEFAULT_MODEL);
    const [rules, setRules] = useStored<EvalRules>(store, 'prob.ev.rules', {
        start: 50000, target: 3000, maxDrawdown: 2000, trailing: 'eod', lockAtStart: true, dailyLoss: 1000, dailyLossAction: 'stop-day', minDays: 5, maxDays: 30, consistency: 0
    });
    const [s, set] = useStored(store, 'prob.ev', { tradesPerDay: 3, stopProfit: 0, paths: 10000, seed: 1, accounts: 3, fee: 150 });
    const [r, prog, busy, run] = useRunner<EvalResult>();
    const model = toModel(m);
    const up = (p: Partial<EvalRules>) => setRules({ ...rules, ...p });
    const go = () => typeof model !== 'string' && run(() => evaluation({ rules, model, tradesPerDay: Math.round(s.tradesPerDay), dailyStopProfit: s.stopProfit, paths: Math.round(s.paths), seed: Math.round(s.seed) }));
    const multi = r ? multiAccount(r.pPass, Math.max(1, Math.round(s.accounts))) : undefined;
    return <div className='mx-split'>
        <div className='mx-col'>
            <Card title='Account rules' sub='Enter the rules of the evaluation you are taking.'>
                <div className='mx-grid2'>
                    <Num label='Starting balance' unit='$' value={rules.start} onChange={start => up({ start })} />
                    <Num label='Profit target' unit='$' value={rules.target} min={0} onChange={target => up({ target })} />
                    <Num label='Max drawdown' unit='$' value={rules.maxDrawdown} min={0} onChange={maxDrawdown => up({ maxDrawdown })} />
                    <Num label='Daily loss limit (0 = none)' unit='$' value={rules.dailyLoss ?? 0} min={0} onChange={dailyLoss => up({ dailyLoss })} />
                    <Num label='Minimum trading days' value={rules.minDays} min={0} onChange={minDays => up({ minDays })} />
                    <Num label='Deadline (trading days)' value={rules.maxDays} min={1} onChange={maxDays => up({ maxDays })} />
                    <Num label='Consistency: best day ≤ % of profit (0 = off)' unit='%' value={rules.consistency * 100} min={0} max={100} onChange={c => up({ consistency: c / 100 })} />
                </div>
                <div className='mx-row'><span className='mx-dim'>Drawdown</span><Seg value={rules.trailing} options={[{ value: 'eod', label: 'Trailing EOD' }, { value: 'trade', label: 'Trailing per trade' }, { value: 'static', label: 'Static' }]} onChange={trailing => up({ trailing })} /></div>
                <div className='mx-row'><span className='mx-dim'>Trailing stops at start balance</span><Seg value={rules.lockAtStart ? 'y' : 'n'} options={[{ value: 'y', label: 'Yes' }, { value: 'n', label: 'No' }]} onChange={v => up({ lockAtStart: v === 'y' })} /></div>
                <div className='mx-row'><span className='mx-dim'>Daily limit hit</span><Seg value={rules.dailyLossAction} options={[{ value: 'stop-day', label: 'Stop for the day' }, { value: 'fail', label: 'Fails account' }]} onChange={dailyLossAction => up({ dailyLossAction })} /></div>
            </Card>
            <Card title='Your trading'>
                <ModelFields m={m} set={setM} />
                <div className='mx-grid2'>
                    <Num label='Trades per day' value={s.tradesPerDay} min={1} onChange={tradesPerDay => set({ ...s, tradesPerDay })} />
                    <Num label='Stop after daily profit (0 = off)' unit='$' value={s.stopProfit} min={0} onChange={stopProfit => set({ ...s, stopProfit })} />
                    <Num label='Paths' value={s.paths} min={1} max={200000} onChange={paths => set({ ...s, paths })} />
                    <Num label='Seed' value={s.seed} onChange={seed => set({ ...s, seed })} />
                </div>
                {typeof model === 'string' ? <p className='mx-err'>{model}</p>
                    : <button className='mx-btn mx-primary' disabled={busy} onClick={go}>{busy ? `Running… ${Math.round(prog * 100)}%` : 'Simulate evaluation'}</button>}
            </Card>
        </div>
        <div className='mx-col'>
            {r ? <>
                <Card title='Result' sub={`${r.paths.toLocaleString()} simulated attempts · ${r.ms} ms · seed ${r.seed}`}>
                    <div className='mx-stats'>
                        <Stat label='Pass' value={pct(r.pPass, 1)} tone='good' />
                        <Stat label='Fail: drawdown' value={pct(r.pFailDD, 1)} tone='bad' />
                        {rules.dailyLossAction === 'fail' && <Stat label='Fail: daily limit' value={pct(r.pFailDaily, 1)} tone='bad' />}
                        <Stat label='Not finished by deadline' value={pct(r.pIncomplete, 1)} />
                        {r.daysToPass && <Stat label='Days to pass' value={`${r.daysToPass.p50} median`} sub={`middle half ${r.daysToPass.p25}–${r.daysToPass.p75}`} />}
                        <Stat label='Expected attempts to pass' value={r.pPass > 0 ? fmt(1 / r.pPass, 3) : '∞'} />
                        <Stat label='Expected fee cost to pass' value={r.pPass > 0 ? money(s.fee / r.pPass) : '—'} sub={`at ${money(s.fee, 0)} per attempt`} />
                    </div>
                    <div className='mx-grid2'><Num label='Fee per attempt' unit='$' value={s.fee} min={0} onChange={fee => set({ ...s, fee })} /></div>
                </Card>
                {multi && <Card title='Several accounts' sub='Running the same trades on every account makes outcomes move together.'>
                    <div className='mx-grid2'><Num label='Accounts' value={s.accounts} min={1} max={50} onChange={accounts => set({ ...s, accounts })} /></div>
                    <div className='mx-stats'>
                        <Stat label='Same trades: all pass' value={pct(multi.correlated.allPass, 1)} sub='they pass or fail together' />
                        <Stat label='Same trades: none pass' value={pct(multi.correlated.nonePass, 1)} tone='bad' />
                        <Stat label='Independent: at least one' value={pct(multi.independent.atLeastOne, 1)} sub='only if trades are unrelated' />
                        <Stat label='Expected passes' value={fmt(multi.independent.expectedPasses, 3)} sub='same either way' />
                    </div>
                    <LineChart height={140} bars={multi.independent.dist.map((y, k) => ({ x0: k - 0.4, x1: k + 0.4, y }))} xLabel='accounts passed (independent)' xFmt={v => Number.isInteger(v) ? String(v) : ''} yFmt={v => (v * 100).toFixed(0) + '%'} />
                </Card>}
                <Assumptions items={r.assumptions} />
            </> : <Card title='Result'><p className='mx-dim'>Enter the rules and your trading, then simulate.</p></Card>}
        </div>
    </div>;
}

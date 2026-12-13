import * as React from '@theia/core/shared/react';
import { FUTURES, futuresTrade, positionSize, stockTrade, compound, cagr, loanPayment, expectancy, kelly, tradeStats, parsePnl, money, pct } from '../../common/math/finance.js';
import { Assumptions, Card, LineChart, MathStore, Num, Seg, Stat, fmt, useStored } from './ui.js';

type Tab = 'futures' | 'stocks' | 'growth' | 'expectancy' | 'stats';

export function FinanceView({ store }: { store: MathStore }): React.ReactElement {
    const [tab, setTab] = useStored<Tab>(store, 'fin.tab', 'futures');
    return <div className='mx-page'>
        <Seg<Tab> value={tab} onChange={setTab} options={[
            { value: 'futures', label: 'Futures' }, { value: 'stocks', label: 'Stocks' }, { value: 'growth', label: 'Growth & loans' },
            { value: 'expectancy', label: 'Expectancy' }, { value: 'stats', label: 'Trade statistics' }]} />
        {tab === 'futures' && <Futures store={store} />}
        {tab === 'stocks' && <Stocks store={store} />}
        {tab === 'growth' && <Growth store={store} />}
        {tab === 'expectancy' && <Expect store={store} />}
        {tab === 'stats' && <Stats store={store} />}
    </div>;
}

function Futures({ store }: { store: MathStore }): React.ReactElement {
    const [s, set] = useStored(store, 'fin.fut', { sym: 'MNQ', pv: 2, tick: 0.25, contracts: 3, entry: 21000, target: 20, stop: 10, cost: 1.5, risk: 500, unit: 'pts' as 'pts' | 'ticks' });
    const up = (p: Partial<typeof s>) => set({ ...s, ...p });
    const k = s.unit === 'ticks' ? s.tick : 1;
    const t = futuresTrade({ pointValue: s.pv, contracts: s.contracts, targetPts: s.target * k, stopPts: s.stop * k, rtCost: s.cost });
    const size = positionSize(s.risk, s.stop * k, s.pv, s.cost);
    const be = 1 / (1 + t.rr);
    return <div className='mx-split'>
        <Card title='Contract' sub='CME specifications. Edit the point value for anything not listed.'>
            <div className='mx-presets'>{FUTURES.map(f => <button key={f.sym} className={'mx-chip mx-chip-s' + (f.sym === s.sym ? ' mx-on' : '')} title={f.name}
                onClick={() => up({ sym: f.sym, pv: f.pointValue, tick: f.tick })}>{f.sym}</button>)}</div>
            <div className='mx-grid2'>
                <Num label='Point value' unit='$/pt' value={s.pv} onChange={pv => up({ pv, sym: '' })} />
                <Num label='Tick size' unit='pts' value={s.tick} onChange={tick => up({ tick, sym: '' })} />
                <Num label='Contracts' value={s.contracts} min={0} onChange={contracts => up({ contracts })} />
                <Num label='Round-trip cost' unit='$/contract' value={s.cost} min={0} onChange={cost => up({ cost })} />
            </div>
            <div className='mx-row'><span className='mx-dim'>Distances in</span><Seg value={s.unit} options={[{ value: 'pts', label: 'Points' }, { value: 'ticks', label: 'Ticks' }]} onChange={unit => up({ unit })} /></div>
            <div className='mx-grid2'>
                <Num label='Target' unit={s.unit} value={s.target} min={0} onChange={target => up({ target })} />
                <Num label='Stop' unit={s.unit} value={s.stop} min={0} onChange={stop => up({ stop })} />
            </div>
            <p className='mx-small mx-dim'>1 tick = {fmt(s.tick)} pts = {money(s.tick * s.pv)} per contract · 1 pt = {money(s.pv)} per contract</p>
        </Card>
        <div className='mx-col'>
            <Card title='Trade'>
                <div className='mx-stats'>
                    <Stat label='Gross profit' value={money(t.gross)} />
                    <Stat label='Net profit' value={money(t.netProfit)} tone='good' />
                    <Stat label='Net loss' value={money(-t.netLoss)} tone='bad' />
                    <Stat label='Reward : risk' value={Number.isFinite(t.rr) ? `${t.rr.toFixed(2)} : 1` : '—'} tone='acc' />
                    <Stat label='Costs' value={money(t.costs)} />
                    <Stat label='Break-even win rate' value={pct(be, 1)} sub='after costs' />
                </div>
            </Card>
            <Card title='Position size' sub='Most contracts whose stop-out loss, with costs, stays within the budget.'>
                <div className='mx-grid2'><Num label='Max risk' unit='$' value={s.risk} min={0} onChange={risk => up({ risk })} /></div>
                <div className='mx-stats'>
                    <Stat label='Contracts' value={String(size)} tone='acc' />
                    <Stat label='Loss at stop' value={money(-(size * (s.stop * k * s.pv + s.cost)))} />
                </div>
            </Card>
            <Assumptions items={['Fills exactly at target and stop (no slippage).', 'Cost is charged once per contract per round trip.']} />
        </div>
    </div>;
}

function Stocks({ store }: { store: MathStore }): React.ReactElement {
    const [s, set] = useStored(store, 'fin.stk', { shares: 100, entry: 50, exit: 55, fees: 2, short: false, risk: 500, stop: 48 });
    const up = (p: Partial<typeof s>) => set({ ...s, ...p });
    const r = stockTrade({ shares: s.shares, entry: s.entry, exit: s.exit, feesTotal: s.fees, short: s.short });
    const size = positionSize(s.risk, Math.abs(s.entry - s.stop), 1);
    return <div className='mx-split'>
        <Card title='Stock trade'>
            <div className='mx-row'><span className='mx-dim'>Direction</span><Seg value={s.short ? 'short' : 'long'} options={[{ value: 'long', label: 'Long' }, { value: 'short', label: 'Short' }]} onChange={v => up({ short: v === 'short' })} /></div>
            <div className='mx-grid2'>
                <Num label='Shares' value={s.shares} min={0} onChange={shares => up({ shares })} />
                <Num label='Total fees' unit='$' value={s.fees} min={0} onChange={fees => up({ fees })} />
                <Num label='Entry' unit='$' value={s.entry} onChange={entry => up({ entry })} />
                <Num label='Exit' unit='$' value={s.exit} onChange={exit => up({ exit })} />
            </div>
            <div className='mx-stats'>
                <Stat label='P&L' value={money(r.pnl)} tone={r.pnl >= 0 ? 'good' : 'bad'} />
                <Stat label='Return on cost' value={pct(r.roi)} />
                <Stat label='Break-even price' value={money(r.breakEven, 4)} />
                <Stat label='Position cost' value={money(s.entry * s.shares)} />
            </div>
        </Card>
        <Card title='Position size' sub='Shares whose loss at the stop stays within the budget.'>
            <div className='mx-grid2'>
                <Num label='Max risk' unit='$' value={s.risk} min={0} onChange={risk => up({ risk })} />
                <Num label='Stop price' unit='$' value={s.stop} onChange={stop => up({ stop })} />
            </div>
            <div className='mx-stats'>
                <Stat label='Shares' value={String(size)} tone='acc' />
                <Stat label='Capital needed' value={money(size * s.entry)} />
            </div>
        </Card>
    </div>;
}

function Growth({ store }: { store: MathStore }): React.ReactElement {
    const [s, set] = useStored(store, 'fin.grw', { P: 10000, r: 7, n: 12, t: 20, pmt: 200, start: 10000, end: 25000, years: 8, loan: 250000, lr: 6.5, ly: 30 });
    const up = (p: Partial<typeof s>) => set({ ...s, ...p });
    const A = compound(s.P, s.r / 100, s.n, s.t, s.pmt);
    const contributed = s.P + s.pmt * Math.round(s.n * s.t);
    const curve = Array.from({ length: Math.max(1, Math.round(s.t)) + 1 }, (_, y): [number, number] => [y, compound(s.P, s.r / 100, s.n, y, s.pmt)]);
    const paid = Array.from({ length: Math.max(1, Math.round(s.t)) + 1 }, (_, y): [number, number] => [y, s.P + s.pmt * Math.round(s.n * y)]);
    const pay = loanPayment(s.loan, s.lr / 100, s.ly);
    const g = cagr(s.start, s.end, s.years);
    return <div className='mx-col'>
        <div className='mx-split'>
            <Card title='Compound growth' sub='Contributions at the end of each period.'>
                <div className='mx-grid2'>
                    <Num label='Starting amount' unit='$' value={s.P} onChange={P => up({ P })} />
                    <Num label='Annual rate' unit='%' value={s.r} onChange={r => up({ r })} />
                    <Num label='Periods per year' value={s.n} min={1} onChange={n => up({ n })} />
                    <Num label='Years' value={s.t} min={0} onChange={t => up({ t })} />
                    <Num label='Contribution per period' unit='$' value={s.pmt} onChange={pmt => up({ pmt })} />
                </div>
                <div className='mx-stats'>
                    <Stat label='Final value' value={money(A)} tone='acc' />
                    <Stat label='Contributed' value={money(contributed)} />
                    <Stat label='Growth' value={money(A - contributed)} tone='good' />
                </div>
            </Card>
            <Card title='Balance over time'>
                <LineChart height={240} xLabel='years' series={[{ pts: curve, cls: 'mx-acc' }, { pts: paid, cls: 'mx-dim' }]} yFmt={v => '$' + fmt(v, 3)} />
                <p className='mx-small mx-dim'>Blue: balance. Grey: money put in.</p>
            </Card>
        </div>
        <div className='mx-split'>
            <Card title='CAGR' sub='Constant yearly rate that turns start into end.'>
                <div className='mx-grid2'>
                    <Num label='Start value' unit='$' value={s.start} onChange={start => up({ start })} />
                    <Num label='End value' unit='$' value={s.end} onChange={end => up({ end })} />
                    <Num label='Years' value={s.years} min={0} onChange={years => up({ years })} />
                </div>
                <div className='mx-stats'><Stat label='CAGR' value={pct(g)} tone='acc' /></div>
            </Card>
            <Card title='Loan payment' sub='Level monthly payment of an amortizing loan.'>
                <div className='mx-grid2'>
                    <Num label='Principal' unit='$' value={s.loan} onChange={loan => up({ loan })} />
                    <Num label='Annual rate' unit='%' value={s.lr} onChange={lr => up({ lr })} />
                    <Num label='Years' value={s.ly} min={0} onChange={ly => up({ ly })} />
                </div>
                <div className='mx-stats'>
                    <Stat label='Monthly payment' value={money(pay)} tone='acc' />
                    <Stat label='Total paid' value={money(pay * Math.round(s.ly * 12))} />
                    <Stat label='Total interest' value={money(pay * Math.round(s.ly * 12) - s.loan)} />
                </div>
            </Card>
        </div>
    </div>;
}

function Expect({ store }: { store: MathStore }): React.ReactElement {
    const [s, set] = useStored(store, 'fin.exp', { p: 55, w: 300, l: 200, c: 4, n: 100 });
    const up = (p: Partial<typeof s>) => set({ ...s, ...p });
    const e = expectancy({ winRate: s.p / 100, avgWin: s.w, avgLoss: s.l, cost: s.c, trades: s.n });
    const W = s.w - s.c, L = s.l + s.c;
    const kf = kelly(s.p / 100, W / L);
    const sweep = Array.from({ length: 61 }, (_, i): [number, number] => { const p = 0.2 + i * 0.01; return [p * 100, p * W - (1 - p) * L]; });
    return <div className='mx-split'>
        <Card title='Trade model' sub='Each trade either wins avg win or loses avg loss.'>
            <div className='mx-grid2'>
                <Num label='Win rate' unit='%' value={s.p} min={0} max={100} onChange={p => up({ p })} />
                <Num label='Number of trades' value={s.n} min={0} onChange={n => up({ n })} />
                <Num label='Average win' unit='$' value={s.w} onChange={w => up({ w })} />
                <Num label='Average loss' unit='$' value={s.l} onChange={l => up({ l })} />
                <Num label='Cost per trade' unit='$' value={s.c} min={0} onChange={c => up({ c })} />
            </div>
            <LineChart height={200} xLabel='win rate %' series={[{ pts: sweep, cls: 'mx-acc' }]} marks={[{ y: 0, label: 'break-even' }, { x: s.p, label: 'you' }]} yFmt={v => '$' + fmt(v, 3)} />
        </Card>
        <div className='mx-col'>
            <Card title='Results'>
                <div className='mx-stats'>
                    <Stat label='EV per trade' value={money(e.ev)} tone={e.ev >= 0 ? 'good' : 'bad'} />
                    <Stat label={`Expected total (${s.n})`} value={money(e.total)} tone='acc' />
                    <Stat label='SD of total' value={money(e.sdTotal)} sub='spread around the expectation' />
                    <Stat label='Break-even win rate' value={pct(e.breakEvenWinRate)} />
                    <Stat label='Profit factor' value={Number.isFinite(e.profitFactor) ? e.profitFactor.toFixed(2) : '∞'} />
                    <Stat label='Kelly fraction' value={pct(kf, 1)} sub={kf <= 0 ? 'no edge: do not size up' : 'full Kelly; most traders use a fraction'} />
                </div>
            </Card>
            <Card title='Range of totals' sub='Normal approximation for the total over all trades.'>
                <div className='mx-stats'>
                    <Stat label='≈68% between' value={`${money(e.total - e.sdTotal, 0)} … ${money(e.total + e.sdTotal, 0)}`} />
                    <Stat label='≈95% between' value={`${money(e.total - 1.96 * e.sdTotal, 0)} … ${money(e.total + 1.96 * e.sdTotal, 0)}`} />
                </div>
            </Card>
            <Assumptions items={['Trades are independent with a constant win rate.', 'Every win and loss is exactly its average; real trades vary, which widens the range.', 'Cost is subtracted from wins and added to losses.', 'Ranges use a normal approximation; for few trades use Probability → Monte Carlo.']} />
        </div>
    </div>;
}

function Stats({ store }: { store: MathStore }): React.ReactElement {
    const [text, setText] = useStored(store, 'fin.pnl', '');
    const pnl = React.useMemo(() => parsePnl(text), [text]);
    const st = React.useMemo(() => tradeStats(pnl), [pnl]);
    let eq = 0; const curve: [number, number][] = [[0, 0], ...pnl.map((x, i): [number, number] => [i + 1, eq += x])];
    return <div className='mx-split'>
        <Card title='Trade P&L' sub='Paste one P&L per line, or a CSV with a P&L / Profit column. (123.45) counts as negative.'>
            <textarea className='mx-text' value={text} spellCheck={false} placeholder={'pnl\n120\n-64.5\n115.5\n…'} onChange={e => setText(e.target.value)} />
            <p className='mx-small mx-dim'>{pnl.length} trades read.</p>
        </Card>
        <div className='mx-col'>
            {st ? <>
                <Card title='Equity curve'><LineChart height={200} xLabel='trade' series={[{ pts: curve, cls: 'mx-acc' }]} marks={[{ y: 0, label: '0' }]} yFmt={v => '$' + fmt(v, 3)} /></Card>
                <Card title='Statistics' sub='Sharpe and Sortino are per trade, not annualized.'>
                    <div className='mx-stats'>
                        <Stat label='Net' value={money(st.total)} tone={st.total >= 0 ? 'good' : 'bad'} />
                        <Stat label='Win rate' value={pct(st.winRate, 1)} sub={`${st.wins} W · ${st.losses} L`} />
                        <Stat label='Expectancy' value={money(st.expectancy)} />
                        <Stat label='Profit factor' value={Number.isFinite(st.profitFactor) ? st.profitFactor.toFixed(2) : '∞'} />
                        <Stat label='Avg win / loss' value={`${money(st.avgWin, 0)} / ${money(st.avgLoss, 0)}`} />
                        <Stat label='Max drawdown' value={money(st.maxDrawdown)} tone='bad' />
                        <Stat label='Sharpe' value={fmt(st.sharpe, 3)} />
                        <Stat label='Sortino' value={fmt(st.sortino, 3)} />
                        <Stat label='Streaks' value={`${st.maxWinStreak} W · ${st.maxLossStreak} L`} />
                        <Stat label='Best / worst' value={`${money(st.best, 0)} / ${money(st.worst, 0)}`} />
                        <Stat label='VaR 95%' value={money(st.var95)} sub='historical, one trade' />
                        <Stat label='Expected shortfall 95%' value={money(st.es95)} />
                    </div>
                </Card>
            </> : <Card title='Statistics'><p className='mx-dim'>Paste trades to see statistics.</p></Card>}
        </div>
    </div>;
}


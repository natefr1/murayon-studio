/**
 * Financial mathematics. Plain functions, no IO. Money is rounded to cents only
 * for display; internal values keep full double precision (adequate for these
 * magnitudes; ledger-grade decimal arithmetic is out of scope here).
 */

export interface FuturesSpec { sym: string; name: string; pointValue: number; tick: number }

/** CME contract specifications (point value in USD per 1.0 price point, minimum tick). */
export const FUTURES: FuturesSpec[] = [
    { sym: 'MNQ', name: 'Micro E-mini Nasdaq-100', pointValue: 2, tick: 0.25 },
    { sym: 'NQ', name: 'E-mini Nasdaq-100', pointValue: 20, tick: 0.25 },
    { sym: 'MES', name: 'Micro E-mini S&P 500', pointValue: 5, tick: 0.25 },
    { sym: 'ES', name: 'E-mini S&P 500', pointValue: 50, tick: 0.25 },
    { sym: 'MYM', name: 'Micro E-mini Dow', pointValue: 0.5, tick: 1 },
    { sym: 'YM', name: 'E-mini Dow', pointValue: 5, tick: 1 },
    { sym: 'M2K', name: 'Micro E-mini Russell 2000', pointValue: 5, tick: 0.1 },
    { sym: 'RTY', name: 'E-mini Russell 2000', pointValue: 50, tick: 0.1 },
    { sym: 'MGC', name: 'Micro Gold', pointValue: 10, tick: 0.1 },
    { sym: 'GC', name: 'Gold', pointValue: 100, tick: 0.1 },
    { sym: 'MCL', name: 'Micro WTI Crude Oil', pointValue: 100, tick: 0.01 },
    { sym: 'CL', name: 'WTI Crude Oil', pointValue: 1000, tick: 0.01 }
];

export interface FuturesTrade {
    pointValue: number;
    contracts: number;
    targetPts: number;
    stopPts: number;
    /** Round-trip commission + fees per contract. */
    rtCost: number;
}

export function futuresTrade(t: FuturesTrade) {
    const gross = t.targetPts * t.pointValue * t.contracts;
    const grossLoss = t.stopPts * t.pointValue * t.contracts;
    const costs = t.rtCost * t.contracts;
    const netProfit = gross - costs;
    const netLoss = grossLoss + costs;
    return { gross, grossLoss, costs, netProfit, netLoss, rr: netLoss > 0 ? netProfit / netLoss : NaN };
}

export const ticksToPoints = (ticks: number, tick: number) => ticks * tick;
export const pointsToDollars = (pts: number, pointValue: number, contracts = 1) => pts * pointValue * contracts;

/** Contracts/shares so that hitting the stop loses at most `risk` (rounded down). */
export function positionSize(risk: number, stopDistance: number, valuePerUnit: number, perUnitCost = 0): number {
    const lossPerUnit = stopDistance * valuePerUnit + perUnitCost;
    return lossPerUnit > 0 ? Math.floor(risk / lossPerUnit) : 0;
}

export function stockTrade(o: { shares: number; entry: number; exit: number; feesTotal: number; short?: boolean }) {
    const dir = o.short ? -1 : 1;
    const pnl = dir * (o.exit - o.entry) * o.shares - o.feesTotal;
    const cost = o.entry * o.shares;
    const breakEven = o.entry + dir * (o.feesTotal / o.shares);
    return { pnl, roi: cost > 0 ? pnl / cost : NaN, breakEven };
}

/** Future value with periodic compounding and optional end-of-period contributions. */
export function compound(P: number, rate: number, perYear: number, years: number, contribution = 0): number {
    const i = rate / perYear, n = Math.round(perYear * years);
    if (i === 0) { return P + contribution * n; }
    const g = Math.pow(1 + i, n);
    return P * g + contribution * (g - 1) / i;
}

export const cagr = (start: number, end: number, years: number) => Math.pow(end / start, 1 / years) - 1;

/** Level payment of an amortizing loan. */
export function loanPayment(principal: number, annualRate: number, years: number, perYear = 12): number {
    const i = annualRate / perYear, n = Math.round(years * perYear);
    return i === 0 ? principal / n : principal * i / (1 - Math.pow(1 + i, -n));
}

export interface Expectancy { winRate: number; avgWin: number; avgLoss: number; cost: number; trades: number }

/** Two-outcome trade model: a win nets avgWin − cost, a loss costs avgLoss + cost. Trades independent. */
export function expectancy(e: Expectancy) {
    const W = e.avgWin - e.cost, L = e.avgLoss + e.cost, p = e.winRate;
    const ev = p * W - (1 - p) * L;
    const sd = (W + L) * Math.sqrt(p * (1 - p));
    return {
        ev, total: ev * e.trades, sdTotal: sd * Math.sqrt(e.trades),
        breakEvenWinRate: L / (W + L), expWins: p * e.trades, expLosses: (1 - p) * e.trades,
        profitFactor: (1 - p) * L > 0 ? (p * W) / ((1 - p) * L) : Infinity
    };
}

/** Kelly fraction for a two-outcome bet with payoff ratio b (win/loss). */
export const kelly = (p: number, b: number) => p - (1 - p) / b;

export interface TradeStats {
    n: number; wins: number; losses: number; winRate: number;
    avgWin: number; avgLoss: number; expectancy: number; total: number;
    profitFactor: number; payoff: number;
    sharpe: number; sortino: number;
    maxDrawdown: number; recovery: number;
    maxWinStreak: number; maxLossStreak: number;
    best: number; worst: number;
    skew: number; kurtosis: number;
    var95: number; es95: number;
}

/** Statistics of a list of trade P&Ls (in money). Sharpe/Sortino are per trade, not annualized. */
export function tradeStats(pnl: number[]): TradeStats | undefined {
    const n = pnl.length;
    if (!n) { return undefined; }
    const wins = pnl.filter(x => x > 0), losses = pnl.filter(x => x < 0);
    const sum = (a: number[]) => a.reduce((s, x) => s + x, 0);
    const total = sum(pnl), mean = total / n;
    const sd = Math.sqrt(sum(pnl.map(x => (x - mean) ** 2)) / Math.max(1, n - 1));
    const down = Math.sqrt(sum(pnl.map(x => Math.min(0, x) ** 2)) / n);
    let peak = 0, eq = 0, mdd = 0, ws = 0, ls = 0, mws = 0, mls = 0;
    for (const x of pnl) {
        eq += x; peak = Math.max(peak, eq); mdd = Math.max(mdd, peak - eq);
        if (x > 0) { ws++; ls = 0; } else if (x < 0) { ls++; ws = 0; } else { ws = 0; ls = 0; }
        mws = Math.max(mws, ws); mls = Math.max(mls, ls);
    }
    const m3 = sum(pnl.map(x => (x - mean) ** 3)) / n, m2 = sum(pnl.map(x => (x - mean) ** 2)) / n, m4 = sum(pnl.map(x => (x - mean) ** 4)) / n;
    const sorted = [...pnl].sort((a, b) => a - b);
    const k = Math.max(1, Math.floor(0.05 * n));
    const gw = sum(wins), gl = -sum(losses);
    return {
        n, wins: wins.length, losses: losses.length, winRate: wins.length / n,
        avgWin: wins.length ? gw / wins.length : 0, avgLoss: losses.length ? gl / losses.length : 0,
        expectancy: mean, total, profitFactor: gl > 0 ? gw / gl : Infinity,
        payoff: losses.length && wins.length ? (gw / wins.length) / (gl / losses.length) : NaN,
        sharpe: sd > 0 ? mean / sd : NaN, sortino: down > 0 ? mean / down : NaN,
        maxDrawdown: mdd, recovery: mdd > 0 ? total / mdd : Infinity,
        maxWinStreak: mws, maxLossStreak: mls, best: sorted[n - 1], worst: sorted[0],
        skew: m2 > 0 ? m3 / m2 ** 1.5 : NaN, kurtosis: m2 > 0 ? m4 / m2 ** 2 - 3 : NaN,
        var95: -sorted[k - 1], es95: -sum(sorted.slice(0, k)) / k
    };
}

/** Parses P&L numbers from pasted text or a CSV column (first numeric column, or one named pnl/profit). */
export function parsePnl(text: string): number[] {
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (!lines.length) { return []; }
    const head = lines[0].split(/[,;\t]/).map(h => h.trim().toLowerCase());
    const named = head.findIndex(h => /^(p&?l|pnl|profit|net ?profit|realized|result)$/.test(h));
    const rows = named >= 0 ? lines.slice(1) : lines;
    const out: number[] = [];
    for (const r of rows) {
        const cells = r.split(/[,;\t]/);
        const cell = named >= 0 ? cells[named] : cells.find(c => /^\s*[-+(]?\$?\s*[-+]?[\d,]*\.?\d+\)?\s*$/.test(c));
        if (cell === undefined) { continue; }
        const neg = /\(.*\)/.test(cell);
        const v = Number(cell.replace(/[$,()\s]/g, ''));
        if (isFinite(v)) { out.push(neg ? -Math.abs(v) : v); }
    }
    return out;
}

export const money = (v: number, d = 2) => (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export const pct = (v: number, d = 2) => `${(v * 100).toFixed(d)}%`;

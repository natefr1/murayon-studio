/**
 * Monte Carlo simulation. Seeded and reproducible: the same config and seed
 * always produce the same numbers. Runs in chunks so the UI stays responsive.
 */
import { gauss, rng } from './prob.js';

export type TradeModel =
    | { kind: 'fixed'; winRate: number; win: number; loss: number; cost: number }
    | { kind: 'normal'; mean: number; sd: number; cost: number }
    | { kind: 'bootstrap'; sample: number[]; cost: number };

export function describeModel(m: TradeModel): string {
    switch (m.kind) {
        case 'fixed': return `Each trade wins ${(m.winRate * 100).toFixed(1)}% of the time (+${m.win}) or loses (−${m.loss}); cost ${m.cost} per trade; trades independent.`;
        case 'normal': return `Trade P&L ~ Normal(mean ${m.mean}, sd ${m.sd}); cost ${m.cost} per trade; trades independent.`;
        case 'bootstrap': return `Trades drawn with replacement from ${m.sample.length} historical results; cost ${m.cost} per trade; ordering and serial dependence are not preserved.`;
    }
}

function sampler(m: TradeModel, r: () => number): () => number {
    switch (m.kind) {
        case 'fixed': return () => (r() < m.winRate ? m.win : -m.loss) - m.cost;
        case 'normal': return () => m.mean + m.sd * gauss(r) - m.cost;
        case 'bootstrap': {
            const s = m.sample, n = s.length;
            return () => s[Math.floor(r() * n)] - m.cost;
        }
    }
}

export interface McConfig {
    model: TradeModel;
    start: number;
    trades: number;
    paths: number;
    seed: number;
    /** Balance at or below which a path is "ruined" (and stops). */
    ruin: number;
    /** Optional target balance. */
    target?: number;
}

export interface McResult {
    paths: number;
    mean: number; median: number;
    pct: Record<'p5' | 'p25' | 'p50' | 'p75' | 'p95', number>;
    pLoss: number; pRuin: number; pTarget?: number;
    mddMedian: number; mddP95: number;
    streakMedian: number; streakP95: number;
    /** Equity percentile bands at checkpoints, for charting. */
    bands: { step: number; p5: number; p25: number; p50: number; p75: number; p95: number }[];
    /** A few full sample paths. */
    samples: number[][];
    /** Histogram of ending balances. */
    hist: { x0: number; x1: number; n: number }[];
    seed: number;
    ms: number;
}

const quant = (sorted: ArrayLike<number>, q: number) => {
    const n = sorted.length; if (!n) { return NaN; }
    const i = (n - 1) * q, lo = Math.floor(i), hi = Math.ceil(i);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
};

/** Incremental Monte Carlo: call step() until done, then result(). */
export function monteCarlo(cfg: McConfig) {
    const r = rng(cfg.seed);
    const draw = sampler(cfg.model, r);
    const P = cfg.paths, T = cfg.trades;
    const CK = Math.min(40, T);
    const ckSteps = Array.from({ length: CK + 1 }, (_, i) => Math.round(i * T / CK));
    const ck = new Float32Array(P * (CK + 1));
    const ends = new Float64Array(P), mdd = new Float64Array(P), streak = new Float64Array(P);
    let ruined = 0, hitTarget = 0, done = 0;
    const samples: number[][] = [];
    const t0 = Date.now();

    function step(maxPaths: number): boolean {
        const until = Math.min(P, done + maxPaths);
        for (let p = done; p < until; p++) {
            let eq = cfg.start, peak = eq, dd = 0, ls = 0, mls = 0, dead = false, reached = false;
            const keep = p < 12 ? [eq] : undefined;
            let ci = 1;
            ck[p * (CK + 1)] = eq;
            for (let t = 1; t <= T; t++) {
                if (!dead) {
                    const x = draw();
                    eq += x;
                    if (x < 0) { ls++; if (ls > mls) { mls = ls; } } else { ls = 0; }
                    if (eq > peak) { peak = eq; } else if (peak - eq > dd) { dd = peak - eq; }
                    if (cfg.target !== undefined && !reached && eq >= cfg.target) { reached = true; }
                    if (eq <= cfg.ruin) { dead = true; }
                }
                if (keep) { keep.push(eq); }
                while (ci <= CK && ckSteps[ci] === t) { ck[p * (CK + 1) + ci] = eq; ci++; }
            }
            ends[p] = eq; mdd[p] = dd; streak[p] = mls;
            if (dead) { ruined++; }
            if (reached) { hitTarget++; }
            if (keep) { samples.push(keep); }
        }
        done = until;
        return done >= P;
    }

    function result(): McResult {
        const sorted = Float64Array.from(ends).sort();
        const bands = ckSteps.map((s, i) => {
            const col = new Float64Array(P);
            for (let p = 0; p < P; p++) { col[p] = ck[p * (CK + 1) + i]; }
            col.sort();
            return { step: s, p5: quant(col, 0.05), p25: quant(col, 0.25), p50: quant(col, 0.5), p75: quant(col, 0.75), p95: quant(col, 0.95) };
        });
        const mdds = Float64Array.from(mdd).sort(), st = Float64Array.from(streak).sort();
        const lo = sorted[0], hi = sorted[P - 1], B = 40, w = (hi - lo) / B || 1;
        const hist = Array.from({ length: B }, (_, i) => ({ x0: lo + i * w, x1: lo + (i + 1) * w, n: 0 }));
        for (const v of sorted) { if (Number.isFinite(v)) { hist[Math.max(0, Math.min(B - 1, Math.floor((v - lo) / w)))].n++; } }
        let sum = 0, loss = 0;
        for (const v of sorted) { sum += v; if (v < cfg.start) { loss++; } }
        return {
            paths: P, mean: sum / P, median: quant(sorted, 0.5),
            pct: { p5: quant(sorted, 0.05), p25: quant(sorted, 0.25), p50: quant(sorted, 0.5), p75: quant(sorted, 0.75), p95: quant(sorted, 0.95) },
            pLoss: loss / P, pRuin: ruined / P, pTarget: cfg.target !== undefined ? hitTarget / P : undefined,
            mddMedian: quant(mdds, 0.5), mddP95: quant(mdds, 0.95), streakMedian: quant(st, 0.5), streakP95: quant(st, 0.95),
            bands, samples, hist, seed: cfg.seed, ms: Date.now() - t0
        };
    }

    return { step, result, get progress() { return done / P; } };
}

/** Runs a simulation to completion synchronously (tests, small jobs). */
export function runSync<T>(sim: { step(n: number): boolean; result(): T }): T {
    while (!sim.step(5000)) { /* continue */ }
    return sim.result();
}

/** Runs a simulation in slices, yielding to the event loop between slices. */
export async function runAsync<T>(sim: { step(n: number): boolean; result(): T; progress: number }, onProgress?: (p: number) => void, slice = 2000): Promise<T> {
    while (!sim.step(slice)) {
        onProgress?.(sim.progress);
        await new Promise(r => setTimeout(r, 0));
    }
    onProgress?.(1);
    return sim.result();
}

// ---------------------------------------------------------------- evaluations

export interface EvalRules {
    start: number;
    target: number;          // profit target (money above start)
    maxDrawdown: number;     // trailing drawdown amount
    trailing: 'eod' | 'trade' | 'static';
    /** Stop trailing once the drawdown floor reaches the starting balance. */
    lockAtStart: boolean;
    dailyLoss?: number;      // daily loss limit (money), optional
    dailyLossAction: 'stop-day' | 'fail';
    minDays: number;
    maxDays: number;         // deadline in trading days
    /** Consistency: best day must be ≤ this share of total profit at pass (0 = off). */
    consistency: number;
}

export interface EvalConfig {
    rules: EvalRules;
    model: TradeModel;
    tradesPerDay: number;
    /** Stop trading for the day once day P&L reaches this (0 = off). */
    dailyStopProfit: number;
    paths: number;
    seed: number;
}

export interface EvalResult {
    paths: number;
    pPass: number; pFailDD: number; pFailDaily: number; pIncomplete: number;
    daysToPass: { p25: number; p50: number; p75: number } | undefined;
    endBalanceMedian: number;
    assumptions: string[];
    seed: number; ms: number;
}

export const EVAL_ASSUMPTIONS = [
    'P&L is applied per closed trade. Open-trade (unrealized) swings inside a trade are not modeled, so intraday trailing-drawdown breaches caused by unrealized drawdown are under-counted.',
    'Trades are independent and identically distributed under the chosen trade model.',
    'If the profit target is reached before the minimum number of trading days, the remaining required days are assumed to be traded flat.',
    'Fees for evaluations and resets are not deducted from the account.'
];

export function evaluation(cfg: EvalConfig) {
    const r = rng(cfg.seed);
    const draw = sampler(cfg.model, r);
    const R = cfg.rules;
    let done = 0, pass = 0, failDD = 0, failDaily = 0, incomplete = 0;
    const days: number[] = [], ends: number[] = [];
    const t0 = Date.now();

    function one(): void {
        let bal = R.start, peak = R.start, best = 0, day = 0;
        let floor = R.start - R.maxDrawdown;
        const goal = R.start + R.target;
        for (day = 1; day <= R.maxDays; day++) {
            let dayPnl = 0;
            for (let t = 0; t < cfg.tradesPerDay; t++) {
                const x = draw();
                bal += x; dayPnl += x;
                if (R.trailing === 'trade' && bal > peak) {
                    peak = bal;
                    floor = Math.max(floor, peak - R.maxDrawdown);
                    if (R.lockAtStart) { floor = Math.min(floor, R.start); }
                }
                if (bal <= floor) { failDD++; ends.push(bal); return; }
                if (R.dailyLoss && dayPnl <= -R.dailyLoss) {
                    if (R.dailyLossAction === 'fail') { failDaily++; ends.push(bal); return; }
                    break;
                }
                if (cfg.dailyStopProfit > 0 && dayPnl >= cfg.dailyStopProfit) { break; }
                if (bal >= goal) { break; }
            }
            if (R.trailing === 'eod' && bal > peak) {
                peak = bal;
                floor = Math.max(floor, peak - R.maxDrawdown);
                if (R.lockAtStart) { floor = Math.min(floor, R.start); }
            }
            best = Math.max(best, dayPnl);
            const profit = bal - R.start;
            const consistent = !R.consistency || (profit > 0 && best <= R.consistency * profit);
            if (bal >= goal && consistent) {
                pass++; days.push(Math.max(day, R.minDays)); ends.push(bal); return;
            }
        }
        incomplete++; ends.push(bal);
    }

    function step(n: number): boolean {
        const until = Math.min(cfg.paths, done + n);
        for (; done < until; done++) { one(); }
        return done >= cfg.paths;
    }

    function result(): EvalResult {
        const P = cfg.paths;
        const d = [...days].sort((a, b) => a - b);
        const e = [...ends].sort((a, b) => a - b);
        const assumptions = [...EVAL_ASSUMPTIONS, describeModel(cfg.model)];
        if (R.trailing === 'eod') { assumptions.unshift('Trailing drawdown floor updates from end-of-day balances.'); }
        if (R.trailing === 'trade') { assumptions.unshift('Trailing drawdown floor updates after every closed trade (closest available approximation to intraday trailing).'); }
        return {
            paths: P, pPass: pass / P, pFailDD: failDD / P, pFailDaily: failDaily / P, pIncomplete: incomplete / P,
            daysToPass: d.length ? { p25: quant(d, 0.25), p50: quant(d, 0.5), p75: quant(d, 0.75) } : undefined,
            endBalanceMedian: quant(e, 0.5), assumptions, seed: cfg.seed, ms: Date.now() - t0
        };
    }
    return { step, result, get progress() { return done / cfg.paths; } };
}

/**
 * Several accounts running the same signals. With identical rules and trades,
 * outcomes are perfectly correlated: they pass or fail together. Shown next to
 * the independent case to make the difference explicit.
 */
export function multiAccount(pPass: number, accounts: number) {
    const binom = (k: number) => {
        let c = 1; for (let i = 0; i < k; i++) { c = c * (accounts - i) / (i + 1); }
        return c * Math.pow(pPass, k) * Math.pow(1 - pPass, accounts - k);
    };
    return {
        correlated: { allPass: pPass, nonePass: 1 - pPass, expectedPasses: pPass * accounts },
        independent: {
            atLeastOne: 1 - Math.pow(1 - pPass, accounts),
            nonePass: Math.pow(1 - pPass, accounts),
            dist: Array.from({ length: accounts + 1 }, (_, k) => binom(k)),
            expectedPasses: pPass * accounts
        }
    };
}

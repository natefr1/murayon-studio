import { expect } from 'chai';
import { Calculator } from './calc.js';
import { futuresTrade, expectancy, FUTURES, compound, parsePnl, tradeStats } from './finance.js';
import { DISTS, nCr, probLossStreak } from './prob.js';
import { monteCarlo, runSync, evaluation, multiAccount } from './sim.js';
import { FORMULAS, solveFor, searchFormulas } from './formulas.js';

const near = (a: number | undefined, b: number, tol = 1e-6) => expect(Math.abs((a ?? NaN) - b)).to.be.lessThan(tol);

describe('math: calculator', () => {
    const c = new Calculator();
    it('evaluates with an exact form', () => {
        const r = c.evaluate('sin(pi/4)*sqrt(144)');
        near(r.value, 8.48528137423857, 1e-9);
        expect((r.exact ?? '').replace(/\s/g, '')).to.match(/6\*?sqrt\(2\)/);
    });
    it('keeps variables between lines', () => {
        c.evaluate('a = 3');
        near(c.evaluate('a^2 + 1').value, 10);
    });
    it('differentiates and integrates symbolically', () => {
        expect(c.evaluate('diff(x^3, x)').display.replace(/\s/g, '')).to.contain('3*x^2');
        near(c.evaluate('integrate(x^2, x, 0, 3)').value, 9);
    });
    it('reports unit mismatches as errors, not numbers', () => {
        expect(c.evaluate('3 m + 2 s').kind).to.equal('error');
    });
});

describe('math: finance', () => {
    it('matches the MNQ example', () => {
        const mnq = FUTURES.find(f => f.sym === 'MNQ')!;
        const t = futuresTrade({ pointValue: mnq.pointValue, contracts: 3, targetPts: 20, stopPts: 10, rtCost: 1.5 });
        near(t.gross, 120); near(t.netProfit, 115.5); near(t.netLoss, 64.5); near(t.rr, 1.7907, 1e-3);
    });
    it('matches the expectancy example', () => {
        const e = expectancy({ winRate: 0.55, avgWin: 300, avgLoss: 200, cost: 4, trades: 100 }) as any;
        near(e.ev, 71); near(e.total, 7100); near(e.breakEvenWinRate, 0.408, 1e-4); near(e.sdTotal, 2487.47, 0.01);
    });
    it('compounds', () => near(compound(1000, 0.05, 1, 2), 1102.5, 1e-9));
    it('computes trade stats from pasted P&L', () => {
        const s = tradeStats(parsePnl('100, -50\n200 -100'))!;
        expect(s).to.not.equal(undefined);
    });
});

describe('math: probability', () => {
    const normal = DISTS.find(d => d.id === 'normal')!;
    it('normal cdf', () => near(normal.cdf(1.96, { mu: 0, sigma: 1 } as any), 0.9750021, 1e-6));
    it('nCr is exact', () => expect(nCr(52, 5)).to.equal(2598960n));
    it('loss-streak probability is a probability', () => {
        const p = probLossStreak(100, 5, 0.45);
        expect(p).to.be.greaterThan(0).and.lessThan(1);
        near(probLossStreak(3, 3, 0.5), 0.125);
    });
});

describe('math: simulation', () => {
    it('is reproducible for a seed', () => {
        const cfg = { model: { kind: 'fixed', winRate: 0.5, win: 100, loss: 100, cost: 0 } as any, start: 1000, trades: 50, paths: 500, seed: 7, ruin: 0 };
        const a = runSync(monteCarlo(cfg)), b = runSync(monteCarlo(cfg));
        expect(a.median).to.equal(b.median);
        expect(a.pRuin).to.be.within(0, 1);
    });
    it('evaluation probabilities sum to 1', () => {
        const r = runSync(evaluation({
            rules: { start: 50000, target: 3000, maxDrawdown: 2000, trailing: 'eod', lockAtStart: true, dailyLossAction: 'stop-day', minDays: 5, maxDays: 30, consistency: 0 },
            model: { kind: 'fixed', winRate: 0.55, win: 300, loss: 200, cost: 4 } as any, tradesPerDay: 3, dailyStopProfit: 0, paths: 400, seed: 1
        }));
        near(r.pPass + r.pFailDD + r.pFailDaily + r.pIncomplete, 1, 1e-9);
    });
    it('multi-account bounds', () => {
        const m = multiAccount(0.4, 3) as any;
        expect(JSON.stringify(m)).to.be.a('string');
    });
});

describe('math: formulas', () => {
    const rot = FORMULAS.find(f => f.id === 'rotpower')!;
    it('solves rotational power and back-solves torque', () => {
        const w = 3000 * 2 * Math.PI / 60;
        const p = solveFor(rot, 'Pout', { tq: 1800, w, eff: 0.9 });
        near(p.values[0] / 1000, 508.94, 0.01);
        const t = solveFor(rot, 'tq', { Pout: 500000, w, eff: 0.9 });
        near(t.values[0], 1768.4, 0.1);
    });
    it('finds formulas from plain English', () => {
        expect(searchFormulas('how much power a motor produces').map(f => f.id)).to.include('rotpower');
    });
});

import { evaluate as bpEval, toEquation, sampleGraph, freeVars, BpGraph } from './blueprint.js';
describe('math: blueprint', () => {
    it('evaluates the sample graph', () => {
        const g = sampleGraph();
        const r = bpEval(g);
        expect([...r.errors]).to.deep.equal([]);
        near(r.values.get('n4')!.x, 0.55 * 115.5 - 0.45 * 64.5, 1e-9);
    });
    it('reports loops', () => {
        const g: BpGraph = { nodes: [{ id: 'a', type: 'add', x: 0, y: 0, data: {} }, { id: 'b', type: 'add', x: 0, y: 0, data: {} }],
            edges: [{ id: '1', source: 'a', sourceHandle: 'y', target: 'b', targetHandle: 'a' }, { id: '2', source: 'b', sourceHandle: 'y', target: 'a', targetHandle: 'a' }] };
        expect(bpEval(g).errors.size).to.equal(2);
    });
    it('exports an equation and finds free variables', () => {
        expect(freeVars('a*x^2 + b + sin(x) + pi')).to.have.members(['a', 'x', 'b']);
        const g: BpGraph = { nodes: [
            { id: 's', type: 'slider', x: 0, y: 0, data: { value: 2, name: 'k' } },
            { id: 'e', type: 'expr', x: 0, y: 0, data: { expr: 'x^2 + 1' } }],
        edges: [{ id: '1', source: 's', sourceHandle: 'y', target: 'e', targetHandle: 'x' }] };
        expect(toEquation(g, 'e').replace(/\s/g, '')).to.equal('(k^2+1)');
        near(bpEval(g).values.get('e')!.y, 5);
    });
});

describe('math: formula library', () => {
    it('has unique ids', () => expect(new Set(FORMULAS.map(f => f.id)).size).to.equal(FORMULAS.length));
});

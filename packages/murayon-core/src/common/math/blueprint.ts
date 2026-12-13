/**
 * Math Blueprint engine: a graph of nodes whose outputs feed other nodes'
 * inputs. Evaluation is a topological pass; cycles and bad inputs are reported
 * per node instead of producing numbers.
 */
import { create, all } from 'mathjs';
import { FORMULAS, solveFor } from './formulas.js';
import { expectancy, compound, futuresTrade, positionSize } from './finance.js';
import { DISTS, probLossStreak } from './prob.js';
import { monteCarlo, runSync } from './sim.js';

const fast = create(all, { number: 'number' });

export type BpData = Record<string, unknown> & { inputs?: Record<string, number> };
export interface BpNode { id: string; type: string; x: number; y: number; data: BpData }
export interface BpEdge { id: string; source: string; sourceHandle: string; target: string; targetHandle: string }
export interface BpGraph { nodes: BpNode[]; edges: BpEdge[] }

export interface BpPort { id: string; label: string; def?: number }
export interface BpParam { id: string; label: string; kind: 'number' | 'text' | 'select'; def: unknown; options?: { value: string; label: string }[] }

export interface BpDef {
    type: string; label: string; cat: string;
    /** Short sentence shown in the palette. */
    help: string;
    params?: BpParam[];
    inputs(d: BpData): BpPort[];
    outputs(d: BpData): BpPort[];
    eval(i: Record<string, number>, d: BpData): Record<string, number>;
    /** Equation form, for export. Absent → the node cannot be expressed as one equation. */
    expr?(i: Record<string, string>, d: BpData): string;
}

const P = (id: string, label = id, def?: number): BpPort => ({ id, label, def });
const out = (...ids: [string, string][]) => () => ids.map(([id, label]) => P(id, label));
const fixed = (...ports: BpPort[]) => () => ports;

const binary = (type: string, label: string, sym: string, f: (a: number, b: number) => number): BpDef => ({
    type, label, cat: 'Math', help: `a ${sym} b`,
    inputs: fixed(P('a', 'a', 0), P('b', 'b', type === 'mul' || type === 'div' || type === 'pow' ? 1 : 0)),
    outputs: out(['y', 'result']),
    eval: ({ a, b }) => ({ y: f(a, b) }),
    expr: ({ a, b }) => `(${a} ${sym} ${b})`
});
const unary = (type: string, label: string, fn: string, f: (a: number) => number): BpDef => ({
    type, label, cat: 'Math', help: `${fn}(x)`,
    inputs: fixed(P('x', 'x', 0)), outputs: out(['y', 'result']),
    eval: ({ x }) => ({ y: f(x) }),
    expr: ({ x }) => `${fn}(${x})`
});

const CONSTANTS: Record<string, [number, string]> = {
    pi: [Math.PI, 'π'], e: [Math.E, 'e'], g: [9.80665, 'g (m/s²)'], c: [299792458, 'c (m/s)'], R: [8.314462618, 'R (J/mol·K)']
};

/** Free variables of a mathjs expression (symbols that are not functions or known constants). */
export function freeVars(expr: string): string[] {
    try {
        const node = fast.parse(expr);
        const names = new Set<string>();
        node.traverse((n, path, parent) => {
            if ((n as { isSymbolNode?: boolean }).isSymbolNode && !(parent && (parent as { isFunctionNode?: boolean }).isFunctionNode && path === 'fn')) {
                const name = (n as unknown as { name: string }).name;
                if (!(name in fast) || /^[a-z]$/i.test(name) && !['e', 'i'].includes(name)) { names.add(name); }
            }
        });
        return [...names].filter(n => !['pi', 'e', 'i', 'Infinity', 'NaN', 'true', 'false'].includes(n));
    } catch { return []; }
}

const num = (d: BpData, k: string, def: number) => (typeof d[k] === 'number' ? d[k] as number : Number(d[k] ?? def));

export const BP_DEFS: BpDef[] = [
    // ---- Inputs
    { type: 'number', label: 'Number', cat: 'Input', help: 'A value you type.', params: [{ id: 'value', label: 'Value', kind: 'number', def: 1 }],
        inputs: () => [], outputs: out(['y', 'value']), eval: (_i, d) => ({ y: num(d, 'value', 0) }), expr: (_i, d) => String(num(d, 'value', 0)) },
    { type: 'slider', label: 'Slider', cat: 'Input', help: 'A value you drag; everything downstream updates live.',
        params: [{ id: 'value', label: 'Value', kind: 'number', def: 5 }, { id: 'min', label: 'Min', kind: 'number', def: 0 }, { id: 'max', label: 'Max', kind: 'number', def: 10 }, { id: 'step', label: 'Step', kind: 'number', def: 0.1 }, { id: 'name', label: 'Name', kind: 'text', def: 'k' }],
        inputs: () => [], outputs: out(['y', 'value']), eval: (_i, d) => ({ y: num(d, 'value', 0) }), expr: (_i, d) => String(d.name || num(d, 'value', 0)) },
    { type: 'constant', label: 'Constant', cat: 'Input', help: 'π, e, g, c, R.',
        params: [{ id: 'which', label: 'Constant', kind: 'select', def: 'pi', options: Object.entries(CONSTANTS).map(([k, [, l]]) => ({ value: k, label: l })) }],
        inputs: () => [], outputs: out(['y', 'value']),
        eval: (_i, d) => ({ y: CONSTANTS[String(d.which ?? 'pi')]?.[0] ?? NaN }), expr: (_i, d) => String(d.which ?? 'pi') },
    // ---- Math
    binary('add', 'Add', '+', (a, b) => a + b),
    binary('sub', 'Subtract', '-', (a, b) => a - b),
    binary('mul', 'Multiply', '*', (a, b) => a * b),
    binary('div', 'Divide', '/', (a, b) => { if (b === 0) { throw new Error('Division by zero'); } return a / b; }),
    binary('pow', 'Power', '^', (a, b) => a ** b),
    unary('sqrt', 'Square root', 'sqrt', x => { if (x < 0) { throw new Error('Square root of a negative number'); } return Math.sqrt(x); }),
    unary('abs', 'Absolute', 'abs', Math.abs),
    unary('sin', 'sin', 'sin', Math.sin),
    unary('cos', 'cos', 'cos', Math.cos),
    unary('ln', 'Natural log', 'log', x => { if (x <= 0) { throw new Error('log of a non-positive number'); } return Math.log(x); }),
    unary('exp', 'Exponential', 'exp', Math.exp),
    { type: 'expr', label: 'Expression', cat: 'Math', help: 'Any formula; its letters become inputs.',
        params: [{ id: 'expr', label: 'Expression', kind: 'text', def: 'a*x^2 + b' }],
        inputs: d => freeVars(String(d.expr ?? '')).map(v => P(v, v, 0)), outputs: out(['y', 'result']),
        eval: (i, d) => {
            const v = fast.evaluate(String(d.expr ?? ''), { ...i });
            if (typeof v !== 'number') { throw new Error('Expression must give a single number'); }
            return { y: v };
        },
        expr: (i, d) => `(${fast.parse(String(d.expr ?? '')).transform(n => {
            const name = (n as unknown as { isSymbolNode?: boolean; name: string }).isSymbolNode ? (n as unknown as { name: string }).name : undefined;
            return name && name in i ? fast.parse(i[name]) : n;
        }).toString()})` },
    { type: 'formula', label: 'Formula', cat: 'Math', help: 'A library formula, solved for the variable you pick.',
        params: [{ id: 'formula', label: 'Formula', kind: 'select', def: 'compound', options: FORMULAS.map(f => ({ value: f.id, label: f.name })) },
            { id: 'target', label: 'Solve for', kind: 'text', def: '' }],
        inputs: d => {
            const f = FORMULAS.find(x => x.id === d.formula); if (!f) { return []; }
            const t = String(d.target || f.vars[0].id);
            return f.vars.filter(v => v.id !== t).map(v => P(v.id, v.name, v.def));
        },
        outputs: d => {
            const f = FORMULAS.find(x => x.id === d.formula); if (!f) { return []; }
            const t = f.vars.find(v => v.id === (d.target || f.vars[0].id)) ?? f.vars[0];
            return [P('y', t.name)];
        },
        eval: (i, d) => {
            const f = FORMULAS.find(x => x.id === d.formula); if (!f) { throw new Error('Unknown formula'); }
            const r = solveFor(f, String(d.target || f.vars[0].id), i);
            if (!r.values.length) { throw new Error(r.error ?? 'No solution'); }
            return { y: r.values.length > 1 ? Math.max(...r.values) : r.values[0] };
        } },
    // ---- Logic
    { type: 'compare', label: 'Compare', cat: 'Logic', help: '1 when a > b, else 0.', inputs: fixed(P('a', 'a', 0), P('b', 'b', 0)), outputs: out(['y', 'a > b']),
        eval: ({ a, b }) => ({ y: a > b ? 1 : 0 }) },
    { type: 'if', label: 'If', cat: 'Logic', help: 'then when condition ≠ 0, else otherwise.',
        inputs: fixed(P('c', 'condition', 1), P('t', 'then', 1), P('f', 'else', 0)), outputs: out(['y', 'result']),
        eval: ({ c, t, f }) => ({ y: c ? t : f }) },
    { type: 'clamp', label: 'Clamp', cat: 'Logic', help: 'Limits x to [min, max].', inputs: fixed(P('x', 'x', 0), P('lo', 'min', 0), P('hi', 'max', 1)), outputs: out(['y', 'result']),
        eval: ({ x, lo, hi }) => ({ y: Math.min(hi, Math.max(lo, x)) }) },
    // ---- Finance
    { type: 'expectancy', label: 'Trade expectancy', cat: 'Finance', help: 'Two-outcome trade model.',
        inputs: fixed(P('p', 'win rate (0–1)', 0.55), P('w', 'avg win', 300), P('l', 'avg loss', 200), P('c', 'cost / trade', 4), P('n', 'trades', 100)),
        outputs: out(['ev', 'EV / trade'], ['total', 'expected total'], ['be', 'break-even win rate'], ['sd', 'SD of total']),
        eval: ({ p, w, l, c, n }) => { const e = expectancy({ winRate: p, avgWin: w, avgLoss: l, cost: c, trades: n }); return { ev: e.ev, total: e.total, be: e.breakEvenWinRate, sd: e.sdTotal }; } },
    { type: 'futures', label: 'Futures trade', cat: 'Finance', help: 'Point value × points × contracts, less round-trip costs.',
        inputs: fixed(P('pv', 'point value', 2), P('n', 'contracts', 1), P('t', 'target pts', 20), P('s', 'stop pts', 10), P('c', 'round-trip cost', 1.5)),
        outputs: out(['np', 'net profit'], ['nl', 'net loss'], ['rr', 'reward : risk']),
        eval: ({ pv, n, t, s, c }) => { const r = futuresTrade({ pointValue: pv, contracts: n, targetPts: t, stopPts: s, rtCost: c }); return { np: r.netProfit, nl: r.netLoss, rr: r.rr }; } },
    { type: 'possize', label: 'Position size', cat: 'Finance', help: 'Units that fit a risk budget.',
        inputs: fixed(P('r', 'risk $', 500), P('d', 'stop distance', 10), P('v', '$ per unit per point', 2), P('c', 'cost per unit', 0)),
        outputs: out(['u', 'units']), eval: ({ r, d, v, c }) => ({ u: positionSize(r, d, v, c) }) },
    { type: 'compound', label: 'Compound growth', cat: 'Finance', help: 'With optional periodic contribution.',
        inputs: fixed(P('P', 'principal', 10000), P('r', 'annual rate', 0.07), P('n', 'periods / year', 12), P('t', 'years', 10), P('pmt', 'contribution / period', 0)),
        outputs: out(['A', 'final value']), eval: ({ P: p, r, n, t, pmt }) => ({ A: compound(p, r, n, t, pmt) }) },
    // ---- Probability
    { type: 'normcdf', label: 'Normal P(X ≤ x)', cat: 'Probability', help: 'Cumulative normal probability.',
        inputs: fixed(P('x', 'x', 0), P('mu', 'μ', 0), P('sigma', 'σ', 1)), outputs: out(['p', 'probability']),
        eval: ({ x, mu, sigma }) => ({ p: DISTS.find(d => d.id === 'normal')!.cdf(x, { mu, sigma }) }) },
    { type: 'binom', label: 'Binomial P(X = k)', cat: 'Probability', help: 'Exactly k successes in n trials.',
        inputs: fixed(P('n', 'n', 10), P('p', 'p', 0.5), P('k', 'k', 5)), outputs: out(['p', 'probability'], ['ge', 'P(X ≥ k)']),
        eval: ({ n, p, k }) => { const b = DISTS.find(d => d.id === 'binomial')!; return { p: b.pdf(k, { n, p }), ge: 1 - b.cdf(k - 1, { n, p }) }; } },
    { type: 'streak', label: 'Losing streak', cat: 'Probability', help: 'P(at least one run of L losses in N trades).',
        inputs: fixed(P('n', 'trades N', 100), P('len', 'streak L', 5), P('q', 'loss rate', 0.45)), outputs: out(['p', 'probability']),
        eval: ({ n, len, q }) => ({ p: probLossStreak(Math.round(n), Math.round(len), q) }) },
    { type: 'montecarlo', label: 'Monte Carlo', cat: 'Simulation', help: 'Simulates equity paths (seeded, reproducible).',
        params: [{ id: 'paths', label: 'Paths', kind: 'number', def: 2000 }, { id: 'seed', label: 'Seed', kind: 'number', def: 1 }],
        inputs: fixed(P('p', 'win rate', 0.55), P('w', 'avg win', 300), P('l', 'avg loss', 200), P('c', 'cost', 4), P('start', 'start balance', 50000), P('n', 'trades', 100), P('ruin', 'ruin level', 48000)),
        outputs: out(['median', 'median end'], ['p5', '5th pct end'], ['ploss', 'P(loss)'], ['pruin', 'P(ruin)'], ['mdd', 'median max DD']),
        eval: (i, d) => {
            const paths = Math.round(num(d, 'paths', 2000));
            if (paths * i.n > 5e6) { throw new Error('Too large for live evaluation (paths × trades > 5,000,000)'); }
            const r = runSync(monteCarlo({ model: { kind: 'fixed', winRate: i.p, win: i.w, loss: i.l, cost: i.c }, start: i.start, trades: Math.round(i.n), paths, seed: num(d, 'seed', 1), ruin: i.ruin }));
            return { median: r.median, p5: r.pct.p5, ploss: r.pLoss, pruin: r.pRuin, mdd: r.mddMedian };
        } },
    // ---- Output
    { type: 'display', label: 'Display', cat: 'Output', help: 'Shows a value.', params: [{ id: 'name', label: 'Label', kind: 'text', def: 'Result' }],
        inputs: fixed(P('x', 'value', 0)), outputs: () => [], eval: ({ x }) => ({ x }) }
];

export const bpDef = (type: string) => BP_DEFS.find(d => d.type === type);

export interface BpEval {
    /** Output values per node. For display nodes, the shown value is under `x`. */
    values: Map<string, Record<string, number>>;
    /** Resolved input values per node (connected or inline). */
    inputs: Map<string, Record<string, number>>;
    errors: Map<string, string>;
}

/** Evaluates the whole graph. Nodes in a cycle or downstream of an error get an error instead of a value. */
export function evaluate(g: BpGraph, cache = new Map<string, { key: string; out: Record<string, number> }>()): BpEval {
    const values = new Map<string, Record<string, number>>(), inputs = new Map<string, Record<string, number>>(), errors = new Map<string, string>();
    const byId = new Map(g.nodes.map(n => [n.id, n]));
    const incoming = new Map<string, BpEdge[]>();
    const indeg = new Map(g.nodes.map(n => [n.id, 0]));
    for (const e of g.edges) {
        if (!byId.has(e.source) || !byId.has(e.target)) { continue; }
        (incoming.get(e.target) ?? incoming.set(e.target, []).get(e.target)!).push(e);
        indeg.set(e.target, (indeg.get(e.target) ?? 0) + 1);
    }
    const queue = g.nodes.filter(n => !indeg.get(n.id)).map(n => n.id);
    const order: string[] = [];
    while (queue.length) {
        const id = queue.shift()!; order.push(id);
        for (const e of g.edges) {
            if (e.source !== id || !byId.has(e.target)) { continue; }
            const d = indeg.get(e.target)! - 1; indeg.set(e.target, d);
            if (d === 0) { queue.push(e.target); }
        }
    }
    for (const n of g.nodes) { if (!order.includes(n.id)) { errors.set(n.id, 'Part of a loop: a value depends on itself.'); } }
    for (const id of order) {
        const n = byId.get(id)!, def = bpDef(n.type);
        if (!def) { errors.set(id, `Unknown node type '${n.type}'`); continue; }
        const vals: Record<string, number> = {};
        let blocked: string | undefined;
        for (const port of def.inputs(n.data)) {
            const e = incoming.get(id)?.find(x => x.targetHandle === port.id);
            if (e) {
                if (errors.has(e.source)) { blocked = 'An input has an error.'; break; }
                const v = values.get(e.source)?.[e.sourceHandle];
                if (v === undefined) { blocked = `Input "${port.label}" is connected to a missing output.`; break; }
                vals[port.id] = v;
            } else {
                vals[port.id] = n.data.inputs?.[port.id] ?? port.def ?? 0;
            }
        }
        inputs.set(id, vals);
        if (blocked) { errors.set(id, blocked); continue; }
        try {
            const key = n.type === 'montecarlo' ? JSON.stringify([vals, n.data.paths, n.data.seed]) : '';
            const hit = key ? cache.get(id) : undefined;
            const o = hit && hit.key === key ? hit.out : def.eval(vals, n.data);
            if (key) { cache.set(id, { key, out: o }); }
            for (const [k, v] of Object.entries(o)) { if (!Number.isFinite(v)) { throw new Error(`${k} is not a finite number`); } }
            values.set(id, o);
        } catch (e) { errors.set(id, (e as Error).message); }
    }
    return { values, inputs, errors };
}

/**
 * Builds the single equation behind a node's output by substituting upstream
 * nodes. Throws when a node on the way has no equation form (finance,
 * probability and simulation nodes).
 */
export function toEquation(g: BpGraph, nodeId: string, port = 'y', seen = new Set<string>()): string {
    const n = g.nodes.find(x => x.id === nodeId);
    if (!n) { throw new Error('Missing node'); }
    if (seen.has(nodeId)) { throw new Error('The graph contains a loop.'); }
    const def = bpDef(n.type);
    if (n.type === 'display') { const e = g.edges.find(x => x.target === nodeId); if (!e) { throw new Error('Display is not connected.'); } return toEquation(g, e.source, e.sourceHandle, seen); }
    if (!def?.expr || port !== 'y') { throw new Error(`"${def?.label ?? n.type}" has no single-equation form.`); }
    const args: Record<string, string> = {};
    for (const p of def.inputs(n.data)) {
        const e = g.edges.find(x => x.target === nodeId && x.targetHandle === p.id);
        args[p.id] = e ? toEquation(g, e.source, e.sourceHandle, new Set([...seen, nodeId])) : String(n.data.inputs?.[p.id] ?? p.def ?? 0);
    }
    return def.expr(args, n.data);
}

export function simplifyEquation(eq: string): string {
    try { return fast.simplify(eq).toString(); } catch { return eq; }
}

/** A starting graph: a futures trade feeding an expectancy model and a Monte Carlo. */
export function sampleGraph(): BpGraph {
    return {
        nodes: [
            { id: 'n1', type: 'slider', x: 40, y: 40, data: { value: 0.55, min: 0.3, max: 0.8, step: 0.01, name: 'winRate' } },
            { id: 'n2', type: 'futures', x: 40, y: 230, data: { inputs: { pv: 2, n: 3, t: 20, s: 10, c: 1.5 } } },
            { id: 'n3', type: 'expectancy', x: 400, y: 40, data: { inputs: { c: 0, n: 100 } } },
            { id: 'n4', type: 'display', x: 760, y: 40, data: { name: 'EV per trade' } },
            { id: 'n5', type: 'montecarlo', x: 760, y: 220, data: { paths: 2000, seed: 1, inputs: { c: 0, start: 50000, n: 100, ruin: 48000 } } },
            { id: 'n6', type: 'display', x: 1120, y: 260, data: { name: 'P(ruin)' } }
        ],
        edges: [
            { id: 'e1', source: 'n1', sourceHandle: 'y', target: 'n3', targetHandle: 'p' },
            { id: 'e2', source: 'n2', sourceHandle: 'np', target: 'n3', targetHandle: 'w' },
            { id: 'e3', source: 'n2', sourceHandle: 'nl', target: 'n3', targetHandle: 'l' },
            { id: 'e4', source: 'n3', sourceHandle: 'ev', target: 'n4', targetHandle: 'x' },
            { id: 'e5', source: 'n1', sourceHandle: 'y', target: 'n5', targetHandle: 'p' },
            { id: 'e6', source: 'n2', sourceHandle: 'np', target: 'n5', targetHandle: 'w' },
            { id: 'e7', source: 'n2', sourceHandle: 'nl', target: 'n5', targetHandle: 'l' },
            { id: 'e8', source: 'n5', sourceHandle: 'pruin', target: 'n6', targetHandle: 'x' }
        ]
    };
}

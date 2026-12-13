/**
 * MURAYON Mathematics — calculator core.
 *
 * Two engines, always labelled in the result:
 *  - numeric: mathjs with 64-digit BigNumbers, units, matrices, complex numbers
 *  - symbolic: nerdamer (exact forms, derivatives, integrals, equation solving, limits)
 * Nothing is guessed: if an engine cannot produce a result the calculator says so.
 */
import { all, create, MathJsInstance } from 'mathjs';
import nerdamer from 'nerdamer-prime';

export type Angle = 'rad' | 'deg';

export interface CalcSettings {
    angle: Angle;
    /** Significant digits shown for decimal results. */
    digits: number;
}

export type ResultKind = 'number' | 'symbolic' | 'list' | 'unit' | 'matrix' | 'bool' | 'complex' | 'text' | 'assign' | 'error';

export interface CalcResult {
    input: string;
    kind: ResultKind;
    /** Main display text. */
    display: string;
    /** Exact form when it differs from the decimal (e.g. 6*sqrt(2)). */
    exact?: string;
    /** LaTeX of the result, when available. */
    latex?: string;
    /** LaTeX of the input, when it parses. */
    inputLatex?: string;
    /** Numeric value, when the result is a real number. */
    value?: number;
    /** Variable assigned, for `name = expr`. */
    assigned?: string;
    engine: 'numeric' | 'symbolic';
    /** Notes such as "numerical approximation" or "no closed form found". */
    note?: string;
    error?: string;
}

const TRIG = ['sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'asin', 'acos', 'atan'];

export const DEFAULT_SETTINGS: CalcSettings = { angle: 'rad', digits: 12 };

const SYMBOLIC = /^\s*(diff|derivative|integrate|int|solve|nsolve|limit|lim|simplify|factor|expand|taylor|series|partfrac)\s*\(/i;

/** Splits "a, b(c, d), e" on top-level commas. */
export function splitArgs(s: string): string[] {
    const out: string[] = [];
    let depth = 0, cur = '';
    for (const ch of s) {
        if ('([{'.includes(ch)) { depth++; }
        if (')]}'.includes(ch)) { depth--; }
        if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; continue; }
        cur += ch;
    }
    if (cur.trim()) { out.push(cur.trim()); }
    return out;
}

/** Strips the outer `name( … )` and returns the inner argument list. */
function callArgs(input: string): { fn: string; args: string[] } {
    const m = /^\s*([a-z]+)\s*\(([\s\S]*)\)\s*$/i.exec(input);
    if (!m) { throw new Error('Expected name(arguments)'); }
    return { fn: m[1].toLowerCase(), args: splitArgs(m[2]) };
}

export class Calculator {
    readonly num: MathJsInstance;
    /** Plain-number instance used for fast numeric work (plots, nsolve). */
    readonly fast: MathJsInstance;
    readonly vars = new Map<string, unknown>();
    settings: CalcSettings;

    constructor(settings: CalcSettings = DEFAULT_SETTINGS) {
        this.settings = { ...settings };
        this.num = create(all, { number: 'BigNumber', precision: 64 });
        this.fast = create(all, { number: 'number' });
    }

    /** Scope for evaluation: user variables plus degree-mode trig overrides. */
    private scope(): Map<string, unknown> {
        const sc = new Map(this.vars);
        if (this.settings.angle === 'deg') {
            const m = this.num;
            const toRad = (x: unknown) => m.multiply(x as never, m.divide(m.pi, 180) as never);
            const toDeg = (x: unknown) => m.multiply(x as never, m.divide(180, m.pi) as never);
            for (const f of ['sin', 'cos', 'tan', 'sec', 'csc', 'cot'] as const) {
                sc.set(f, (x: unknown) => (m[f] as (v: unknown) => unknown)(toRad(x)));
            }
            for (const f of ['asin', 'acos', 'atan'] as const) {
                sc.set(f, (x: unknown) => toDeg((m[f] as (v: unknown) => unknown)(x)));
            }
        }
        return sc;
    }

    private fmt(v: unknown): string {
        return this.num.format(v as never, { precision: this.settings.digits, lowerExp: -9, upperExp: 15 });
    }

    evaluate(raw: string): CalcResult {
        const input = raw.trim();
        if (!input) { return { input, kind: 'text', display: '', engine: 'numeric' }; }
        try {
            if (SYMBOLIC.test(input)) { return this.symbolic(input); }
            return this.numeric(input);
        } catch (e) {
            return { input, kind: 'error', display: 'Error', error: explain(e as Error), engine: SYMBOLIC.test(input) ? 'symbolic' : 'numeric' };
        }
    }

    private numeric(input: string): CalcResult {
        const m = this.num;
        let inputLatex: string | undefined;
        try { inputLatex = m.parse(input).toTex({ parenthesis: 'auto', implicit: 'hide' }); } catch { /* shown as error below */ }
        const scope = this.scope();
        const before = new Set(scope.keys());
        const raw = m.evaluate(input, scope);
        // Persist assignments (but not the trig overrides).
        let assigned: string | undefined;
        for (const [k, v] of scope) {
            if (!before.has(k) || (this.vars.has(k) && this.vars.get(k) !== v && !TRIG.includes(k))) {
                if (!(typeof v === 'function' && TRIG.includes(k))) { this.vars.set(k, v); assigned = k; }
            }
        }
        const val = (raw && (raw as { entries?: unknown[] }).entries && m.typeOf(raw) === 'ResultSet')
            ? (raw as { entries: unknown[] }).entries.at(-1) : raw;
        const base: Partial<CalcResult> = { input, inputLatex, engine: 'numeric', assigned };
        const type = m.typeOf(val);
        if (type === 'BigNumber' || type === 'number' || type === 'Fraction') {
            const n = m.number(val as never) as number;
            this.vars.set('ans', val);
            return { ...base, kind: assigned ? 'assign' : 'number', display: this.fmt(val), value: n, exact: this.exactOf(input, n), latex: undefined } as CalcResult;
        }
        if (type === 'Unit') { this.vars.set('ans', val); return { ...base, kind: 'unit', display: this.fmt(val) } as CalcResult; }
        if (type === 'DenseMatrix' || type === 'Matrix' || Array.isArray(val)) {
            this.vars.set('ans', val);
            let latex: string | undefined;
            try { latex = m.parse(m.format(val as never, { precision: 10 })).toTex(); } catch { /* plain display */ }
            return { ...base, kind: 'matrix', display: this.fmt(val), latex } as CalcResult;
        }
        if (type === 'Complex') { this.vars.set('ans', val); return { ...base, kind: 'complex', display: this.fmt(val) } as CalcResult; }
        if (type === 'boolean') { return { ...base, kind: 'bool', display: String(val) } as CalcResult; }
        if (type === 'string') { return { ...base, kind: 'text', display: String(val) } as CalcResult; }
        if (type === 'function') { return { ...base, kind: 'assign', display: `${assigned ?? 'function'} defined` } as CalcResult; }
        return { ...base, kind: 'text', display: this.fmt(val) } as CalcResult;
    }

    /** Exact form from the symbolic engine, only when it adds information. */
    private exactOf(input: string, n: number): string | undefined {
        if (this.settings.angle === 'deg' && /\b(a?(sin|cos|tan|sec|csc|cot))\s*\(/.test(input)) { return undefined; }
        const numericVars = [...this.vars].filter(([, v]) => ['BigNumber', 'number'].includes(this.num.typeOf(v)));
        // Only plain arithmetic over numbers, known functions, constants and numeric variables.
        const known = ['sqrt', 'sin', 'cos', 'tan', 'ln', 'log', 'exp', 'abs', 'pi', 'e', ...numericVars.map(([k]) => k)];
        const stripped = input.replace(new RegExp(`\\b(${known.map(k => k.replace(/[^\w]/g, '')).join('|')})\\b`, 'g'), '');
        if (!/^[\d\s+\-*/^().,!]*$/.test(stripped)) { return undefined; }
        try {
            const subs: Record<string, string> = {};
            for (const [k, v] of numericVars) { if (k !== 'ans') { subs[k] = String(this.num.number(v as never)); } }
            if (/\bans\b/.test(input)) { return undefined; }
            // nerdamer.simplify() turns surds into large rationals, so keep the plain
            // symbolic form and rationalise 1/sqrt(n) denominators instead.
            let simp = nerdamer(input.replace(/\bln\(/g, 'log('), subs).toString();
            simp = simp.replace(/sqrt\((\d+)\)\^\(-1\)/g, '(sqrt($1)/$1)');
            simp = nerdamer(simp).toString().replace(/\s+/g, '');
            const check = Number(nerdamer(simp).evaluate().text('decimals'));
            if (!isFinite(check) || Math.abs(check - n) > 1e-9 * Math.max(1, Math.abs(n))) { return undefined; }
            if (simp.length > 48 || /^-?\d+(\.\d+)?$/.test(simp) || /\d{7,}/.test(simp) || !/sqrt|pi|\/|\^|\be\b/.test(simp)) { return undefined; }
            return simp;
        } catch { return undefined; }
    }

    private symbolic(input: string): CalcResult {
        const { fn, args } = callArgs(input);
        const tex = (s: string) => { try { return nerdamer(s).toTeX(); } catch { return undefined; } };
        const done = (display: string, extra: Partial<CalcResult> = {}): CalcResult =>
            ({ input, kind: 'symbolic', display, latex: tex(display), engine: 'symbolic', ...extra });
        const varOf = (i: number) => args[i] ?? 'x';
        switch (fn) {
            case 'diff': case 'derivative': {
                const n = args[2] ? Number(args[2]) : 1;
                return done(nerdamer.diff(args[0], varOf(1), n).toString());
            }
            case 'integrate': case 'int': {
                if (args.length >= 4) {
                    const r = nerdamer.defint(args[0], args[2], args[3], varOf(1));
                    const dec = Number(r.evaluate().text('decimals'));
                    return { ...done(r.toString()), value: dec, exact: r.toString(), display: this.fmt(this.num.bignumber(dec)), kind: 'number', note: 'Definite integral' };
                }
                const r = nerdamer.integrate(args[0], varOf(1)).toString();
                if (/integrate\(/.test(r)) { return done(r, { note: 'No closed-form antiderivative found by the symbolic engine.' }); }
                return done(`${r} + C`, { latex: `${tex(r)} + C` });
            }
            case 'solve': {
                const sols = nerdamer.solve(args[0], varOf(1)).toString().replace(/^\[|\]$/g, '');
                if (!sols) {
                    return done('No solution found', { kind: 'text', note: `The symbolic engine found no closed-form solution. Try nsolve(${args[0]}, ${varOf(1)}, guess) for a numerical root.` });
                }
                const list = splitArgs(sols);
                const decs = list.map(s => { try { return Number(nerdamer(s).evaluate().text('decimals')); } catch { return NaN; } });
                return {
                    input, kind: 'list', engine: 'symbolic', display: `${varOf(1)} = ${list.join(', ')}`,
                    latex: `${varOf(1)} = ${list.map(s => tex(s) ?? s).join(',\\; ')}`,
                    note: decs.every(isFinite) && list.some(s => /sqrt|\/|pi|i/.test(s)) ? `≈ ${decs.map(d => +d.toPrecision(10)).join(', ')}` : undefined
                };
            }
            case 'nsolve': {
                const guess = args[2] ? Number(this.num.evaluate(args[2])) : 1;
                const root = newton(this.fast, args[0], varOf(1), guess);
                if (root === undefined) { return { input, kind: 'error', display: 'Did not converge', engine: 'numeric', error: 'Newton/secant iteration did not converge from that starting guess. Try another guess.' }; }
                return { input, kind: 'number', display: this.fmt(this.num.bignumber(root)), value: root, engine: 'numeric', note: `Numerical root near ${guess} (tolerance 1e-12)` };
            }
            case 'limit': case 'lim': {
                const r = nerdamer.limit(args[0], varOf(1), args[2] ?? '0').toString();
                return done(r);
            }
            case 'simplify': return done(nerdamer.simplify(args[0]).toString());
            case 'factor': return done(nerdamer.factor(args[0]).toString());
            case 'expand': return done(nerdamer.expand(args[0]).toString());
            case 'partfrac': return done(nerdamer('partfrac(' + args[0] + ',' + varOf(1) + ')').toString());
            case 'taylor': case 'series': {
                // taylor(f, x, about, order)
                const x = varOf(1), a = args[2] ?? '0', order = Math.min(30, Math.max(0, Math.round(Number(args[3] ?? 5))));
                if (!Number.isFinite(order)) { throw new Error('Order must be a whole number'); }
                const terms: string[] = [];
                let d = args[0];
                for (let k = 0; k <= order; k++) {
                    const c = nerdamer(d, { [x]: a }).toString();
                    if (c !== '0') { terms.push(`(${c})/${factorial(k)}*(${x}-(${a}))^${k}`); }
                    d = nerdamer.diff(d, x).toString();
                }
                const series = terms.length ? nerdamer(terms.join('+')).expand().toString() : '0';
                return done(series, { note: `Taylor polynomial of order ${order} about ${x} = ${a}` });
            }
        }
        throw new Error(`Unknown function ${fn}`);
    }
}

function factorial(n: number): number { let r = 1; for (let i = 2; i <= n; i++) { r *= i; } return r; }

/** Newton's method with numeric derivative; secant fallback. Equation "a = b" becomes a - (b). */
export function newton(m: MathJsInstance, expr: string, x: string, guess: number): number | undefined {
    const e = expr.includes('=') ? expr.replace(/(.*)=(.*)/, '($1)-($2)') : expr;
    const f = m.compile(e);
    const at = (v: number) => Number(f.evaluate({ [x]: v }));
    let v = guess;
    for (let i = 0; i < 100; i++) {
        const fv = at(v);
        if (!isFinite(fv)) { return undefined; }
        if (Math.abs(fv) < 1e-13) { return v; }
        const h = 1e-7 * Math.max(1, Math.abs(v));
        const d = (at(v + h) - at(v - h)) / (2 * h);
        if (!isFinite(d) || d === 0) { return undefined; }
        const nv = v - fv / d;
        if (Math.abs(nv - v) < 1e-12 * Math.max(1, Math.abs(nv))) { return Math.abs(at(nv)) < 1e-8 ? nv : undefined; }
        v = nv;
    }
    return undefined;
}

function explain(e: Error): string {
    const m = e.message;
    if (/Units do not match/.test(m)) { return 'Units do not match — the quantities have different dimensions (e.g. kilograms and volts).'; }
    if (/Undefined symbol (\w+)/.test(m)) { return `Unknown name "${/Undefined symbol (\w+)/.exec(m)![1]}". Define it first, e.g. ${/Undefined symbol (\w+)/.exec(m)![1]} = 5`; }
    if (/Unexpected end of expression/.test(m)) { return 'The expression is incomplete (a bracket or operand is missing).'; }
    if (/Parenthesis \) expected/.test(m)) { return 'A closing bracket ) is missing.'; }
    return m;
}

/** Base conversions for programmer mode. */
export function bases(n: number): { dec: string; hex: string; bin: string; oct: string } | undefined {
    if (!Number.isInteger(n) || Math.abs(n) > Number.MAX_SAFE_INTEGER) { return undefined; }
    const b = BigInt(n);
    const neg = b < 0n;
    const abs = neg ? -b : b;
    const s = (r: number) => (neg ? '-' : '') + abs.toString(r).toUpperCase();
    return { dec: b.toString(), hex: s(16), bin: s(2).replace(/\B(?=(\d{4})+(?!\d))/g, ' '), oct: s(8) };
}

/** Probability distributions, combinatorics and a seeded RNG. */

/** mulberry32 — small, fast, seedable. Reproducible across runs and platforms. */
export function rng(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/** Standard normal sample (Box–Muller). */
export function gauss(r: () => number): number {
    let u = 0;
    while (u === 0) { u = r(); }
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
}

/** erf, Abramowitz–Stegun 7.1.26 refined with series for small |x|; |error| < 1e-12 on tested range. */
export function erf(x: number): number {
    const s = Math.sign(x), ax = Math.abs(x);
    if (ax < 2) {
        // Maclaurin series
        let sum = ax, term = ax, k = 0;
        do { k++; term *= -ax * ax / k; sum += term / (2 * k + 1); } while (Math.abs(term) > 1e-17 && k < 200);
        return s * 2 / Math.sqrt(Math.PI) * sum;
    }
    // Continued fraction for erfc
    let f = 0;
    for (let k = 60; k >= 1; k--) { f = k / 2 / (ax + f); }
    return s * (1 - Math.exp(-ax * ax) / Math.sqrt(Math.PI) / (ax + f));
}

export function lgamma(x: number): number {
    // Lanczos approximation (g=7, n=9)
    const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
        12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (x < 0.5) { return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x); }
    x -= 1;
    let a = c[0];
    const t = x + 7.5;
    for (let i = 1; i < 9; i++) { a += c[i] / (x + i); }
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

/** Regularized incomplete beta I_x(a,b) via continued fraction (Numerical Recipes betacf). */
export function ibeta(x: number, a: number, b: number): number {
    if (x <= 0) { return 0; }
    if (x >= 1) { return 1; }
    const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    const cf = (xx: number, aa: number, bb: number) => {
        const tiny = 1e-300;
        let c = 1, d = 1 - (aa + bb) * xx / (aa + 1);
        if (Math.abs(d) < tiny) { d = tiny; }
        d = 1 / d;
        let h = d;
        for (let m = 1; m <= 300; m++) {
            const m2 = 2 * m;
            let an = m * (bb - m) * xx / ((aa + m2 - 1) * (aa + m2));
            d = 1 + an * d; if (Math.abs(d) < tiny) { d = tiny; } c = 1 + an / c; if (Math.abs(c) < tiny) { c = tiny; }
            d = 1 / d; h *= d * c;
            an = -(aa + m) * (aa + bb + m) * xx / ((aa + m2) * (aa + m2 + 1));
            d = 1 + an * d; if (Math.abs(d) < tiny) { d = tiny; } c = 1 + an / c; if (Math.abs(c) < tiny) { c = tiny; }
            d = 1 / d;
            const del = d * c; h *= del;
            if (Math.abs(del - 1) < 3e-16) { break; }
        }
        return h;
    };
    return x < (a + 1) / (a + b + 2) ? bt * cf(x, a, b) / a : 1 - bt * cf(1 - x, b, a) / b;
}

/** Inverse standard normal CDF (Acklam) with one Halley refinement step. */
export function normInv(p: number): number {
    if (p <= 0) { return -Infinity; }
    if (p >= 1) { return Infinity; }
    const a = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
    const b = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
    const c = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
    const d = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
    const pl = 0.02425;
    let x: number;
    if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    else if (p <= 1 - pl) { const q = p - 0.5, r = q * q; x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
    else { const q = Math.sqrt(-2 * Math.log(1 - p)); x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    const e = 0.5 * (1 + erf(x / Math.SQRT2)) - p;
    const u = e * Math.sqrt(2 * Math.PI) * Math.exp(x * x / 2);
    return x - u / (1 + x * u / 2);
}

export interface Dist {
    id: string; name: string; discrete: boolean;
    params: { id: string; label: string; def: number; min?: number; int?: boolean }[];
    pdf(x: number, p: Record<string, number>): number;
    cdf(x: number, p: Record<string, number>): number;
    mean(p: Record<string, number>): number;
    variance(p: Record<string, number>): number;
    /** Range worth plotting. */
    range(p: Record<string, number>): [number, number];
    note: string;
}

const lchoose = (n: number, k: number) => lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1);

export const DISTS: Dist[] = [
    {
        id: 'normal', name: 'Normal', discrete: false, note: 'Continuous, symmetric about μ.',
        params: [{ id: 'mu', label: 'Mean μ', def: 0 }, { id: 'sigma', label: 'Std dev σ', def: 1, min: 1e-12 }],
        pdf: (x, { mu, sigma }) => Math.exp(-0.5 * ((x - mu) / sigma) ** 2) / (sigma * Math.sqrt(2 * Math.PI)),
        cdf: (x, { mu, sigma }) => 0.5 * (1 + erf((x - mu) / (sigma * Math.SQRT2))),
        mean: p => p.mu, variance: p => p.sigma ** 2, range: p => [p.mu - 4 * p.sigma, p.mu + 4 * p.sigma]
    },
    {
        id: 'binomial', name: 'Binomial', discrete: true, note: 'Number of successes in n independent trials.',
        params: [{ id: 'n', label: 'Trials n', def: 20, min: 0, int: true }, { id: 'p', label: 'Success p', def: 0.5, min: 0 }],
        pdf: (k, { n, p }) => (k < 0 || k > n || !Number.isInteger(k)) ? 0 : (p === 0 ? (k === 0 ? 1 : 0) : p === 1 ? (k === n ? 1 : 0) : Math.exp(lchoose(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p))),
        cdf: (k, { n, p }) => k < 0 ? 0 : k >= n ? 1 : 1 - ibeta(p, Math.floor(k) + 1, n - Math.floor(k)),
        mean: p => p.n * p.p, variance: p => p.n * p.p * (1 - p.p), range: p => [0, p.n]
    },
    {
        id: 'poisson', name: 'Poisson', discrete: true, note: 'Count of events at constant average rate λ.',
        params: [{ id: 'lambda', label: 'Rate λ', def: 4, min: 1e-12 }],
        pdf: (k, { lambda }) => (k < 0 || !Number.isInteger(k)) ? 0 : Math.exp(k * Math.log(lambda) - lambda - lgamma(k + 1)),
        cdf: (k, { lambda }) => { let s = 0; for (let i = 0; i <= Math.floor(k); i++) { s += Math.exp(i * Math.log(lambda) - lambda - lgamma(i + 1)); } return Math.min(1, s); },
        mean: p => p.lambda, variance: p => p.lambda, range: p => [0, Math.ceil(p.lambda + 5 * Math.sqrt(p.lambda) + 3)]
    },
    {
        id: 'exponential', name: 'Exponential', discrete: false, note: 'Waiting time between events at rate λ.',
        params: [{ id: 'lambda', label: 'Rate λ', def: 1, min: 1e-12 }],
        pdf: (x, { lambda }) => x < 0 ? 0 : lambda * Math.exp(-lambda * x),
        cdf: (x, { lambda }) => x < 0 ? 0 : 1 - Math.exp(-lambda * x),
        mean: p => 1 / p.lambda, variance: p => 1 / p.lambda ** 2, range: p => [0, 6 / p.lambda]
    },
    {
        id: 'uniform', name: 'Uniform', discrete: false, note: 'Every value in [a, b] equally likely.',
        params: [{ id: 'a', label: 'Lower a', def: 0 }, { id: 'b', label: 'Upper b', def: 1 }],
        pdf: (x, { a, b }) => (x < a || x > b) ? 0 : 1 / (b - a),
        cdf: (x, { a, b }) => x < a ? 0 : x > b ? 1 : (x - a) / (b - a),
        mean: p => (p.a + p.b) / 2, variance: p => (p.b - p.a) ** 2 / 12, range: p => [p.a - (p.b - p.a) * 0.2, p.b + (p.b - p.a) * 0.2]
    },
    {
        id: 't', name: "Student's t", discrete: false, note: 'Heavier tails than normal; ν degrees of freedom.',
        params: [{ id: 'nu', label: 'Degrees ν', def: 5, min: 1e-6 }],
        pdf: (x, { nu }) => Math.exp(lgamma((nu + 1) / 2) - lgamma(nu / 2)) / Math.sqrt(nu * Math.PI) * Math.pow(1 + x * x / nu, -(nu + 1) / 2),
        cdf: (x, { nu }) => { const ib = ibeta(nu / (nu + x * x), nu / 2, 0.5); return x >= 0 ? 1 - ib / 2 : ib / 2; },
        mean: p => p.nu > 1 ? 0 : NaN, variance: p => p.nu > 2 ? p.nu / (p.nu - 2) : Infinity, range: () => [-6, 6]
    },
    {
        id: 'lognormal', name: 'Log-normal', discrete: false, note: 'ln(X) is normal; positive, right-skewed.',
        params: [{ id: 'mu', label: 'μ of ln X', def: 0 }, { id: 'sigma', label: 'σ of ln X', def: 0.5, min: 1e-12 }],
        pdf: (x, { mu, sigma }) => x <= 0 ? 0 : Math.exp(-((Math.log(x) - mu) ** 2) / (2 * sigma * sigma)) / (x * sigma * Math.sqrt(2 * Math.PI)),
        cdf: (x, { mu, sigma }) => x <= 0 ? 0 : 0.5 * (1 + erf((Math.log(x) - mu) / (sigma * Math.SQRT2))),
        mean: p => Math.exp(p.mu + p.sigma ** 2 / 2), variance: p => (Math.exp(p.sigma ** 2) - 1) * Math.exp(2 * p.mu + p.sigma ** 2),
        range: p => [0, Math.exp(p.mu + 4 * p.sigma)]
    },
    {
        id: 'geometric', name: 'Geometric', discrete: true, note: 'Trials until the first success (k ≥ 1).',
        params: [{ id: 'p', label: 'Success p', def: 0.3, min: 1e-12 }],
        pdf: (k, { p }) => (k < 1 || !Number.isInteger(k)) ? 0 : p * Math.pow(1 - p, k - 1),
        cdf: (k, { p }) => k < 1 ? 0 : 1 - Math.pow(1 - p, Math.floor(k)),
        mean: p => 1 / p.p, variance: p => (1 - p.p) / p.p ** 2, range: p => [1, Math.ceil(Math.log(0.001) / Math.log(1 - p.p)) + 1]
    }
];

/** Exact C(n, k) and P(n, k) as BigInt strings. */
export function nCr(n: number, k: number): bigint {
    if (k < 0 || k > n) { return 0n; }
    k = Math.min(k, n - k);
    let r = 1n;
    for (let i = 1; i <= k; i++) { r = r * BigInt(n - k + i) / BigInt(i); }
    return r;
}
export function nPr(n: number, k: number): bigint {
    if (k < 0 || k > n) { return 0n; }
    let r = 1n;
    for (let i = 0; i < k; i++) { r *= BigInt(n - i); }
    return r;
}

/** P(at least one run of `len` consecutive losses in `n` trades) with loss probability q. Exact DP. */
export function probLossStreak(n: number, len: number, q: number): number {
    // state = current streak length (0..len-1); absorbing when reaching len
    let st = new Float64Array(len); st[0] = 1;
    let hit = 0;
    for (let t = 0; t < n; t++) {
        const nx = new Float64Array(len);
        for (let s = 0; s < len; s++) {
            if (!st[s]) { continue; }
            nx[0] += st[s] * (1 - q);
            if (s + 1 >= len) { hit += st[s] * q; } else { nx[s + 1] += st[s] * q; }
        }
        st = nx;
    }
    return hit;
}

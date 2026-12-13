/**
 * Formula Library. Every formula is an equation that can be solved for any of
 * its variables (symbolically when possible, otherwise numerically), so each
 * entry is also a calculator. Variable ids are plain ASCII so the symbolic
 * engine never confuses them with constants (e, i, pi) or functions.
 */
import nerdamer from 'nerdamer-prime';
import { all, create } from 'mathjs';
import { newton } from './calc.js';

export interface FVar { id: string; sym: string; name: string; unit?: string; def: number }
export interface Formula {
    id: string; name: string; cat: string;
    tex: string;
    /** Equation in engine syntax using the variable ids, e.g. "A = P*(1+r/n)^(n*t)". */
    eq: string;
    vars: FVar[];
    kw: string[];
    assume?: string;
}

const v = (id: string, sym: string, name: string, def: number, unit?: string): FVar => ({ id, sym, name, def, unit });

export const CATEGORIES = ['Finance', 'Trading', 'Probability', 'Mechanics', 'Electrical', 'Thermal & fluids', 'Automotive', 'Geometry', 'Waves & computing'];

export const FORMULAS: Formula[] = [
    // ---------------- Finance
    { id: 'compound', name: 'Compound interest', cat: 'Finance', tex: 'A=P\\left(1+\\frac{r}{n}\\right)^{nt}', eq: 'A = P*(1+r/n)^(n*t)',
        vars: [v('A', 'A', 'Final value', 0, '$'), v('P', 'P', 'Principal', 10000, '$'), v('r', 'r', 'Annual rate (0.05 = 5%)', 0.05), v('n', 'n', 'Compounds per year', 12), v('t', 't', 'Years', 10)],
        kw: ['interest', 'grow', 'savings', 'investment', 'money', 'compounding'], assume: 'Constant rate, periodic compounding, no deposits or withdrawals.' },
    { id: 'contcomp', name: 'Continuous compounding', cat: 'Finance', tex: 'A=Pe^{rt}', eq: 'A = P*exp(r*t)',
        vars: [v('A', 'A', 'Final value', 0, '$'), v('P', 'P', 'Principal', 10000, '$'), v('r', 'r', 'Rate', 0.05), v('t', 't', 'Years', 10)], kw: ['exponential growth', 'continuous interest'] },
    { id: 'simple', name: 'Simple interest', cat: 'Finance', tex: 'I=Prt', eq: 'I = P*r*t',
        vars: [v('I', 'I', 'Interest', 0, '$'), v('P', 'P', 'Principal', 10000, '$'), v('r', 'r', 'Rate', 0.05), v('t', 't', 'Years', 3)], kw: ['interest'] },
    { id: 'doubling', name: 'Doubling time', cat: 'Finance', tex: 't=\\frac{\\ln 2}{\\ln(1+r)}', eq: 't = log(2)/log(1+r)',
        vars: [v('t', 't', 'Periods to double', 0), v('r', 'r', 'Growth per period', 0.07)], kw: ['double', 'how long money takes to double', 'rule of 72'], assume: 'Constant growth rate per period.' },
    { id: 'cagr', name: 'Compound annual growth rate', cat: 'Finance', tex: '\\mathrm{CAGR}=\\left(\\frac{V_1}{V_0}\\right)^{1/t}-1', eq: 'g = (V1/V0)^(1/t)-1',
        vars: [v('g', 'CAGR', 'Annual growth', 0), v('V1', 'V_1', 'End value', 25000, '$'), v('V0', 'V_0', 'Start value', 10000, '$'), v('t', 't', 'Years', 5)], kw: ['annualized return', 'growth rate'] },
    { id: 'pv', name: 'Present value', cat: 'Finance', tex: 'PV=\\frac{FV}{(1+r)^n}', eq: 'PV = FV/(1+r)^n',
        vars: [v('PV', 'PV', 'Present value', 0, '$'), v('FV', 'FV', 'Future value', 10000, '$'), v('r', 'r', 'Discount rate', 0.06), v('n', 'n', 'Periods', 5)], kw: ['discount', 'today value'] },
    { id: 'annuity', name: 'Future value of regular deposits', cat: 'Finance', tex: 'FV=D\\,\\frac{(1+r)^n-1}{r}', eq: 'FV = D*((1+r)^n-1)/r',
        vars: [v('FV', 'FV', 'Future value', 0, '$'), v('D', 'D', 'Deposit per period', 500, '$'), v('r', 'r', 'Rate per period', 0.005), v('n', 'n', 'Periods', 120)], kw: ['annuity', 'saving monthly', 'dca', 'dollar cost averaging'] },
    { id: 'loan', name: 'Loan payment', cat: 'Finance', tex: 'M=L\\,\\frac{i}{1-(1+i)^{-n}}', eq: 'M = L*i/(1-(1+i)^(-n))',
        vars: [v('M', 'M', 'Payment per period', 0, '$'), v('L', 'L', 'Loan amount', 250000, '$'), v('i', 'i', 'Rate per period (annual/12)', 0.065 / 12), v('n', 'n', 'Number of payments', 360)], kw: ['mortgage', 'car loan', 'amortization', 'monthly payment'] },
    { id: 'roi', name: 'Return on investment', cat: 'Finance', tex: '\\mathrm{ROI}=\\frac{G-C}{C}', eq: 'R = (G-C)/C',
        vars: [v('R', 'ROI', 'Return', 0), v('G', 'G', 'Final value', 12000, '$'), v('C', 'C', 'Cost', 10000, '$')], kw: ['profit percent', 'return'] },
    { id: 'real', name: 'Inflation-adjusted return', cat: 'Finance', tex: '1+r_{real}=\\frac{1+r}{1+\\pi_i}', eq: 'rr = (1+r)/(1+inf)-1',
        vars: [v('rr', 'r_{real}', 'Real return', 0), v('r', 'r', 'Nominal return', 0.08), v('inf', '\\pi_i', 'Inflation', 0.03)], kw: ['inflation', 'purchasing power', 'fisher'] },
    { id: 'divyield', name: 'Dividend yield', cat: 'Finance', tex: 'y=\\frac{D}{P}', eq: 'y = D/P',
        vars: [v('y', 'y', 'Yield', 0), v('D', 'D', 'Annual dividend per share', 2, '$'), v('P', 'P', 'Share price', 50, '$')], kw: ['dividend', 'income'] },
    { id: 'peratio', name: 'Price to earnings', cat: 'Finance', tex: 'P/E=\\frac{P}{EPS}', eq: 'PE = P/EPS',
        vars: [v('PE', 'P/E', 'P/E ratio', 0), v('P', 'P', 'Share price', 150), v('EPS', 'EPS', 'Earnings per share', 6)], kw: ['valuation', 'pe ratio'] },
    // ---------------- Trading
    { id: 'expectancy', name: 'Trading expectancy', cat: 'Trading', tex: 'E=pW-(1-p)L', eq: 'Ex = p*W-(1-p)*L',
        vars: [v('Ex', 'E', 'Expected profit per trade', 0, '$'), v('p', 'p', 'Win rate', 0.55), v('W', 'W', 'Average win', 300, '$'), v('L', 'L', 'Average loss', 200, '$')],
        kw: ['is my strategy profitable', 'expected value', 'edge', 'win rate'], assume: 'Two outcomes per trade; trades independent; costs included in W and L.' },
    { id: 'breakeven', name: 'Break-even win rate', cat: 'Trading', tex: 'p^*=\\frac{L}{W+L}', eq: 'pb = L/(W+L)',
        vars: [v('pb', 'p^*', 'Break-even win rate', 0), v('W', 'W', 'Average win', 300, '$'), v('L', 'L', 'Average loss', 200, '$')], kw: ['minimum win rate', 'reward to risk'] },
    { id: 'kelly', name: 'Kelly fraction', cat: 'Trading', tex: 'f^*=p-\\frac{1-p}{b}', eq: 'f = p-(1-p)/b',
        vars: [v('f', 'f^*', 'Fraction of capital', 0), v('p', 'p', 'Win probability', 0.55), v('b', 'b', 'Win/loss ratio', 1.5)], kw: ['bet size', 'optimal sizing'], assume: 'Known, constant probabilities; full Kelly is very volatile in practice.' },
    { id: 'possize', name: 'Position size from risk', cat: 'Trading', tex: 'N=\\frac{R}{s\\cdot v}', eq: 'N = R/(s*pv)',
        vars: [v('N', 'N', 'Contracts / shares', 0), v('R', 'R', 'Money at risk', 200, '$'), v('s', 's', 'Stop distance (points)', 10), v('pv', 'v', 'Value per point per unit', 2, '$')], kw: ['how many contracts', 'risk per trade', 'lot size'] },
    { id: 'pfactor', name: 'Profit factor', cat: 'Trading', tex: 'PF=\\frac{\\text{gross profit}}{\\text{gross loss}}', eq: 'PF = GP/GL',
        vars: [v('PF', 'PF', 'Profit factor', 0), v('GP', 'GP', 'Gross profit', 15000, '$'), v('GL', 'GL', 'Gross loss', 10000, '$')], kw: ['strategy quality'] },
    { id: 'sharpe', name: 'Sharpe ratio', cat: 'Trading', tex: 'S=\\frac{R_p-R_f}{\\sigma_p}', eq: 'S = (Rp-Rf)/sd',
        vars: [v('S', 'S', 'Sharpe ratio', 0), v('Rp', 'R_p', 'Portfolio return', 0.15), v('Rf', 'R_f', 'Risk-free return', 0.04), v('sd', '\\sigma_p', 'Volatility', 0.2)], kw: ['risk adjusted return'] },
    { id: 'annualvol', name: 'Annualized volatility', cat: 'Trading', tex: '\\sigma_{y}=\\sigma_d\\sqrt{252}', eq: 'sy = sd*sqrt(N)',
        vars: [v('sy', '\\sigma_y', 'Annual volatility', 0), v('sd', '\\sigma_d', 'Daily volatility', 0.012), v('N', 'N', 'Periods per year', 252)], kw: ['how much a stock fluctuates', 'volatility', 'standard deviation'] },
    // ---------------- Probability
    { id: 'streak', name: 'Probability of k losses in a row', cat: 'Probability', tex: 'P=q^k', eq: 'P = q^k',
        vars: [v('P', 'P', 'Probability', 0), v('q', 'q', 'Loss probability', 0.45), v('k', 'k', 'Consecutive losses', 5)],
        kw: ['chance of losing five trades', 'losing streak', 'consecutive'], assume: 'Probability that a specific run of k trades are all losses. For "at least one streak in n trades" use Probability Lab.' },
    { id: 'bayes', name: "Bayes' theorem", cat: 'Probability', tex: 'P(A|B)=\\frac{P(B|A)P(A)}{P(B)}', eq: 'PAB = PBA*PA/PB',
        vars: [v('PAB', 'P(A|B)', 'Posterior', 0), v('PBA', 'P(B|A)', 'Likelihood', 0.9), v('PA', 'P(A)', 'Prior', 0.01), v('PB', 'P(B)', 'Evidence', 0.05)], kw: ['conditional probability', 'posterior'] },
    { id: 'zscore', name: 'z-score', cat: 'Probability', tex: 'z=\\frac{x-\\mu}{\\sigma}', eq: 'z = (x-mu)/sd',
        vars: [v('z', 'z', 'z-score', 0), v('x', 'x', 'Value', 115), v('mu', '\\mu', 'Mean', 100), v('sd', '\\sigma', 'Std dev', 15)], kw: ['standard score', 'normal'] },
    { id: 'stderr', name: 'Standard error of the mean', cat: 'Probability', tex: 'SE=\\frac{s}{\\sqrt{n}}', eq: 'SE = s/sqrt(n)',
        vars: [v('SE', 'SE', 'Standard error', 0), v('s', 's', 'Sample std dev', 12), v('n', 'n', 'Sample size', 36)], kw: ['sampling', 'uncertainty'] },
    { id: 'ci', name: 'Margin of error (95%)', cat: 'Probability', tex: 'ME=1.96\\frac{s}{\\sqrt{n}}', eq: 'ME = 1.96*s/sqrt(n)',
        vars: [v('ME', 'ME', 'Margin of error', 0), v('s', 's', 'Std dev', 12), v('n', 'n', 'Sample size', 100)], kw: ['confidence interval'], assume: 'Large sample, approximately normal sampling distribution.' },
    { id: 'ev2', name: 'Expected value (two outcomes)', cat: 'Probability', tex: 'E=p\\,a+(1-p)\\,b', eq: 'Ex = p*a+(1-p)*b',
        vars: [v('Ex', 'E', 'Expected value', 0), v('p', 'p', 'Probability of a', 0.3), v('a', 'a', 'Outcome a', 100), v('b', 'b', 'Outcome b', -20)], kw: ['expectation', 'average outcome'] },
    // ---------------- Mechanics
    { id: 'newton2', name: "Newton's second law", cat: 'Mechanics', tex: 'F=ma', eq: 'F = m*a',
        vars: [v('F', 'F', 'Force', 0, 'N'), v('m', 'm', 'Mass', 10, 'kg'), v('a', 'a', 'Acceleration', 9.81, 'm/s²')], kw: ['force', 'acceleration'] },
    { id: 'ke', name: 'Kinetic energy', cat: 'Mechanics', tex: 'E_k=\\tfrac12 mv^2', eq: 'Ek = m*vel^2/2',
        vars: [v('Ek', 'E_k', 'Kinetic energy', 0, 'J'), v('m', 'm', 'Mass', 1200, 'kg'), v('vel', 'v', 'Speed', 27, 'm/s')], kw: ['energy', 'moving'] },
    { id: 'pe', name: 'Gravitational potential energy', cat: 'Mechanics', tex: 'E_p=mgh', eq: 'Ep = m*g*h',
        vars: [v('Ep', 'E_p', 'Potential energy', 0, 'J'), v('m', 'm', 'Mass', 10, 'kg'), v('g', 'g', 'Gravity', 9.80665, 'm/s²'), v('h', 'h', 'Height', 5, 'm')], kw: ['height energy'] },
    { id: 'rotpower', name: 'Rotational power (with efficiency)', cat: 'Mechanics', tex: 'P_{out}=\\tau\\,\\omega\\,\\eta', eq: 'Pout = tq*w*eff',
        vars: [v('Pout', 'P_{out}', 'Output power', 0, 'W'), v('tq', '\\tau', 'Torque', 1800, 'N·m'), v('w', '\\omega', 'Angular speed', 314.159265, 'rad/s'), v('eff', '\\eta', 'Efficiency', 0.9)],
        kw: ['how much power a motor produces', 'generator', 'torque power', 'shaft power'], assume: 'Steady state. ω (rad/s) = RPM × 2π / 60.' },
    { id: 'rpm', name: 'RPM to angular speed', cat: 'Mechanics', tex: '\\omega=\\frac{2\\pi N}{60}', eq: 'w = 2*pi*N/60',
        vars: [v('w', '\\omega', 'Angular speed', 0, 'rad/s'), v('N', 'N', 'Speed', 3000, 'rpm')], kw: ['rpm', 'rad/s', 'convert'] },
    { id: 'power', name: 'Power from work', cat: 'Mechanics', tex: 'P=\\frac{W}{t}', eq: 'P = Wk/t',
        vars: [v('P', 'P', 'Power', 0, 'W'), v('Wk', 'W', 'Work', 5000, 'J'), v('t', 't', 'Time', 10, 's')], kw: ['work rate'] },
    { id: 'momentum', name: 'Momentum', cat: 'Mechanics', tex: 'p=mv', eq: 'pm = m*vel',
        vars: [v('pm', 'p', 'Momentum', 0, 'kg·m/s'), v('m', 'm', 'Mass', 2, 'kg'), v('vel', 'v', 'Velocity', 3, 'm/s')], kw: [] },
    { id: 'centripetal', name: 'Centripetal force', cat: 'Mechanics', tex: 'F=\\frac{mv^2}{r}', eq: 'F = m*vel^2/r',
        vars: [v('F', 'F', 'Force', 0, 'N'), v('m', 'm', 'Mass', 1, 'kg'), v('vel', 'v', 'Speed', 10, 'm/s'), v('r', 'r', 'Radius', 2, 'm')], kw: ['circular motion'] },
    { id: 'kin1', name: 'Velocity under constant acceleration', cat: 'Mechanics', tex: 'v=v_0+at', eq: 'vel = v0+a*t',
        vars: [v('vel', 'v', 'Final velocity', 0, 'm/s'), v('v0', 'v_0', 'Initial velocity', 0, 'm/s'), v('a', 'a', 'Acceleration', 3, 'm/s²'), v('t', 't', 'Time', 5, 's')], kw: ['kinematics', 'how quickly something changes'] },
    { id: 'kin2', name: 'Distance under constant acceleration', cat: 'Mechanics', tex: 's=v_0t+\\tfrac12at^2', eq: 's = v0*t+a*t^2/2',
        vars: [v('s', 's', 'Distance', 0, 'm'), v('v0', 'v_0', 'Initial velocity', 0, 'm/s'), v('a', 'a', 'Acceleration', 3, 'm/s²'), v('t', 't', 'Time', 5, 's')], kw: ['kinematics', 'displacement'] },
    { id: 'hooke', name: "Hooke's law", cat: 'Mechanics', tex: 'F=kx', eq: 'F = k*x',
        vars: [v('F', 'F', 'Force', 0, 'N'), v('k', 'k', 'Spring constant', 500, 'N/m'), v('x', 'x', 'Extension', 0.1, 'm')], kw: ['spring'] },
    { id: 'stress', name: 'Normal stress', cat: 'Mechanics', tex: '\\sigma=\\frac{F}{A}', eq: 'st = F/Ar',
        vars: [v('st', '\\sigma', 'Stress', 0, 'Pa'), v('F', 'F', 'Force', 10000, 'N'), v('Ar', 'A', 'Cross-section area', 0.0005, 'm²')], kw: ['how strong a metal beam needs to be', 'strength', 'load'] },
    { id: 'beam', name: 'Cantilever tip deflection', cat: 'Mechanics', tex: '\\delta=\\frac{FL^3}{3EI}', eq: 'dl = F*Lb^3/(3*Ey*I)',
        vars: [v('dl', '\\delta', 'Deflection', 0, 'm'), v('F', 'F', 'Tip load', 1000, 'N'), v('Lb', 'L', 'Length', 2, 'm'), v('Ey', 'E', "Young's modulus", 200e9, 'Pa'), v('I', 'I', 'Second moment of area', 8e-6, 'm⁴')],
        kw: ['beam', 'bending', 'deflection'], assume: 'Linear elastic, small deflection, point load at the free end.' },
    { id: 'pressure', name: 'Pressure', cat: 'Mechanics', tex: 'p=\\frac{F}{A}', eq: 'pr = F/Ar',
        vars: [v('pr', 'p', 'Pressure', 0, 'Pa'), v('F', 'F', 'Force', 500, 'N'), v('Ar', 'A', 'Area', 0.01, 'm²')], kw: [] },
    { id: 'density', name: 'Density', cat: 'Mechanics', tex: '\\rho=\\frac{m}{V}', eq: 'rho = m/Vol',
        vars: [v('rho', '\\rho', 'Density', 0, 'kg/m³'), v('m', 'm', 'Mass', 7.85, 'kg'), v('Vol', 'V', 'Volume', 0.001, 'm³')], kw: ['mass volume'] },
    // ---------------- Electrical
    { id: 'ohm', name: "Ohm's law", cat: 'Electrical', tex: 'V=IR', eq: 'V = I*R',
        vars: [v('V', 'V', 'Voltage', 0, 'V'), v('I', 'I', 'Current', 2, 'A'), v('R', 'R', 'Resistance', 10, 'Ω')], kw: ['voltage', 'current', 'resistance'] },
    { id: 'epower', name: 'Electrical power', cat: 'Electrical', tex: 'P=VI', eq: 'P = V*I',
        vars: [v('P', 'P', 'Power', 0, 'W'), v('V', 'V', 'Voltage', 230, 'V'), v('I', 'I', 'Current', 5, 'A')], kw: ['watts'] },
    { id: 'joule', name: 'Resistive loss', cat: 'Electrical', tex: 'P=I^2R', eq: 'P = I^2*R',
        vars: [v('P', 'P', 'Power lost', 0, 'W'), v('I', 'I', 'Current', 10, 'A'), v('R', 'R', 'Resistance', 0.2, 'Ω')], kw: ['heat', 'copper loss'] },
    { id: 'battery', name: 'Battery runtime', cat: 'Electrical', tex: 't=\\frac{C\\,V\\,\\eta}{P}', eq: 't = C*V*eff/P',
        vars: [v('t', 't', 'Runtime', 0, 'h'), v('C', 'C', 'Capacity', 100, 'Ah'), v('V', 'V', 'Voltage', 12, 'V'), v('eff', '\\eta', 'Usable fraction', 0.9), v('P', 'P', 'Load', 60, 'W')],
        kw: ['how much a battery can power', 'runtime', 'battery life'], assume: 'Constant load; capacity independent of discharge rate.' },
    { id: 'capE', name: 'Capacitor energy', cat: 'Electrical', tex: 'E=\\tfrac12CV^2', eq: 'Ec = C*V^2/2',
        vars: [v('Ec', 'E', 'Energy', 0, 'J'), v('C', 'C', 'Capacitance', 0.001, 'F'), v('V', 'V', 'Voltage', 50, 'V')], kw: [] },
    { id: 'rc', name: 'RC time constant', cat: 'Electrical', tex: '\\tau=RC', eq: 'tc = R*C',
        vars: [v('tc', '\\tau', 'Time constant', 0, 's'), v('R', 'R', 'Resistance', 10000, 'Ω'), v('C', 'C', 'Capacitance', 0.0001, 'F')], kw: ['charging', 'filter'] },
    { id: 'xl', name: 'Inductive reactance', cat: 'Electrical', tex: 'X_L=2\\pi fL', eq: 'XL = 2*pi*f*Lh',
        vars: [v('XL', 'X_L', 'Reactance', 0, 'Ω'), v('f', 'f', 'Frequency', 60, 'Hz'), v('Lh', 'L', 'Inductance', 0.1, 'H')], kw: ['impedance', 'inductor'] },
    { id: 'xc', name: 'Capacitive reactance', cat: 'Electrical', tex: 'X_C=\\frac{1}{2\\pi fC}', eq: 'XC = 1/(2*pi*f*C)',
        vars: [v('XC', 'X_C', 'Reactance', 0, 'Ω'), v('f', 'f', 'Frequency', 60, 'Hz'), v('C', 'C', 'Capacitance', 0.0001, 'F')], kw: ['impedance', 'capacitor'] },
    { id: 'bwire', name: 'Magnetic field of a long wire', cat: 'Electrical', tex: 'B=\\frac{\\mu_0 I}{2\\pi r}', eq: 'B = 4*pi*10^(-7)*I/(2*pi*r)',
        vars: [v('B', 'B', 'Field', 0, 'T'), v('I', 'I', 'Current', 10, 'A'), v('r', 'r', 'Distance', 0.01, 'm')], kw: ['magnetic', 'flux', 'electromagnetism'], assume: 'Infinitely long straight conductor in vacuum (μ₀ = 4π×10⁻⁷).' },
    // ---------------- Thermal & fluids
    { id: 'heat', name: 'Sensible heat', cat: 'Thermal & fluids', tex: 'Q=mc\\Delta T', eq: 'Q = m*c*dT',
        vars: [v('Q', 'Q', 'Heat', 0, 'J'), v('m', 'm', 'Mass', 1, 'kg'), v('c', 'c', 'Specific heat', 4186, 'J/(kg·K)'), v('dT', '\\Delta T', 'Temperature change', 10, 'K')], kw: ['heating', 'temperature'] },
    { id: 'gas', name: 'Ideal gas law', cat: 'Thermal & fluids', tex: 'pV=nRT', eq: 'pr*Vol = nm*8.314462618*T',
        vars: [v('pr', 'p', 'Pressure', 101325, 'Pa'), v('Vol', 'V', 'Volume', 0, 'm³'), v('nm', 'n', 'Amount', 1, 'mol'), v('T', 'T', 'Temperature', 273.15, 'K')], kw: ['gas', 'pressure volume'] },
    { id: 'conduct', name: 'Conduction through a wall', cat: 'Thermal & fluids', tex: 'q=\\frac{kA\\Delta T}{d}', eq: 'q = k*Ar*dT/d',
        vars: [v('q', 'q', 'Heat flow', 0, 'W'), v('k', 'k', 'Conductivity', 0.04, 'W/(m·K)'), v('Ar', 'A', 'Area', 10, 'm²'), v('dT', '\\Delta T', 'Temperature difference', 20, 'K'), v('d', 'd', 'Thickness', 0.1, 'm')], kw: ['insulation', 'heat transfer'] },
    { id: 'reynolds', name: 'Reynolds number', cat: 'Thermal & fluids', tex: 'Re=\\frac{\\rho vD}{\\mu}', eq: 'Re = rho*vel*D/mu',
        vars: [v('Re', 'Re', 'Reynolds number', 0), v('rho', '\\rho', 'Density', 1000, 'kg/m³'), v('vel', 'v', 'Velocity', 2, 'm/s'), v('D', 'D', 'Diameter', 0.05, 'm'), v('mu', '\\mu', 'Viscosity', 0.001, 'Pa·s')], kw: ['laminar', 'turbulent', 'flow'] },
    { id: 'flow', name: 'Volumetric flow', cat: 'Thermal & fluids', tex: 'Q=Av', eq: 'Qf = Ar*vel',
        vars: [v('Qf', 'Q', 'Flow rate', 0, 'm³/s'), v('Ar', 'A', 'Area', 0.002, 'm²'), v('vel', 'v', 'Velocity', 1.5, 'm/s')], kw: ['flow rate', 'pipe'] },
    { id: 'drag', name: 'Drag force', cat: 'Thermal & fluids', tex: 'F_d=\\tfrac12\\rho v^2C_dA', eq: 'Fd = rho*vel^2*Cd*Ar/2',
        vars: [v('Fd', 'F_d', 'Drag', 0, 'N'), v('rho', '\\rho', 'Air density', 1.225, 'kg/m³'), v('vel', 'v', 'Speed', 30, 'm/s'), v('Cd', 'C_d', 'Drag coefficient', 0.3), v('Ar', 'A', 'Frontal area', 2.2, 'm²')], kw: ['aerodynamics', 'air resistance'] },
    // ---------------- Automotive
    { id: 'hp', name: 'Horsepower from torque', cat: 'Automotive', tex: 'HP=\\frac{T\\cdot\\mathrm{RPM}}{5252}', eq: 'HP = Tq*RPM/5252',
        vars: [v('HP', 'HP', 'Horsepower', 0, 'hp'), v('Tq', 'T', 'Torque', 300, 'lb·ft'), v('RPM', 'RPM', 'Engine speed', 6000, 'rpm')], kw: ['engine power', 'torque'] },
    { id: 'disp', name: 'Engine displacement', cat: 'Automotive', tex: 'V=\\frac{\\pi}{4}b^2 s\\,n', eq: 'Vd = pi/4*b^2*s*n',
        vars: [v('Vd', 'V', 'Displacement', 0, 'cm³'), v('b', 'b', 'Bore', 8.6, 'cm'), v('s', 's', 'Stroke', 8.6, 'cm'), v('n', 'n', 'Cylinders', 4)], kw: ['cc', 'liters', 'bore stroke'] },
    { id: 'cr', name: 'Compression ratio', cat: 'Automotive', tex: 'CR=\\frac{V_s+V_c}{V_c}', eq: 'CR = (Vs+Vc)/Vc',
        vars: [v('CR', 'CR', 'Compression ratio', 0), v('Vs', 'V_s', 'Swept volume per cylinder', 500, 'cm³'), v('Vc', 'V_c', 'Clearance volume', 50, 'cm³')], kw: ['compression'] },
    // ---------------- Geometry
    { id: 'circle', name: 'Area of a circle', cat: 'Geometry', tex: 'A=\\pi r^2', eq: 'Ar = pi*r^2',
        vars: [v('Ar', 'A', 'Area', 0), v('r', 'r', 'Radius', 1)], kw: ['circle'] },
    { id: 'sphere', name: 'Volume of a sphere', cat: 'Geometry', tex: 'V=\\tfrac43\\pi r^3', eq: 'Vol = 4/3*pi*r^3',
        vars: [v('Vol', 'V', 'Volume', 0), v('r', 'r', 'Radius', 1)], kw: ['ball'] },
    { id: 'cylinder', name: 'Volume of a cylinder', cat: 'Geometry', tex: 'V=\\pi r^2h', eq: 'Vol = pi*r^2*h',
        vars: [v('Vol', 'V', 'Volume', 0), v('r', 'r', 'Radius', 1), v('h', 'h', 'Height', 2)], kw: ['tank', 'pipe volume'] },
    { id: 'cone', name: 'Volume of a cone', cat: 'Geometry', tex: 'V=\\tfrac13\\pi r^2h', eq: 'Vol = pi*r^2*h/3',
        vars: [v('Vol', 'V', 'Volume', 0), v('r', 'r', 'Radius', 1), v('h', 'h', 'Height', 2)], kw: [] },
    { id: 'pythag', name: 'Pythagorean theorem', cat: 'Geometry', tex: 'c^2=a^2+b^2', eq: 'c^2 = a^2+b^2',
        vars: [v('c', 'c', 'Hypotenuse', 0), v('a', 'a', 'Side a', 3), v('b', 'b', 'Side b', 4)], kw: ['triangle', 'distance', 'hypotenuse'] },
    // ---------------- Waves & computing
    { id: 'wave', name: 'Wave speed', cat: 'Waves & computing', tex: 'v=f\\lambda', eq: 'vel = f*lam',
        vars: [v('vel', 'v', 'Speed', 0, 'm/s'), v('f', 'f', 'Frequency', 440, 'Hz'), v('lam', '\\lambda', 'Wavelength', 0.78, 'm')], kw: ['frequency', 'wavelength', 'sound'] },
    { id: 'transfer', name: 'Transfer time', cat: 'Waves & computing', tex: 't=\\frac{8S}{B}', eq: 't = 8*S/B',
        vars: [v('t', 't', 'Time', 0, 's'), v('S', 'S', 'Size', 4e9, 'bytes'), v('B', 'B', 'Bandwidth', 1e9, 'bit/s')], kw: ['download time', 'bandwidth', 'network'] }
];

const fast = create(all, { number: 'number' });

export interface SolveResult { values: number[]; method: 'symbolic' | 'numeric'; error?: string }

/** Solves formula `f` for variable `target` given numeric values for the others. */
export function solveFor(f: Formula, target: string, known: Record<string, number>): SolveResult {
    const subs: Record<string, string> = {};
    for (const x of f.vars) { if (x.id !== target) { subs[x.id] = String(known[x.id] ?? x.def); } }
    const [lhs, rhs] = f.eq.split('=');
    const sub = (s: string) => s.replace(/\b[A-Za-z_]\w*\b/g, w => (w in subs ? `(${subs[w]})` : w));
    const eq = `${sub(lhs)}=${sub(rhs)}`;
    try {
        const raw = nerdamer.solve(eq, target).toString().replace(/^\[|\]$/g, '');
        const vals = raw ? raw.split(',').map(s => Number(nerdamer(s).evaluate().text('decimals'))).filter(x => isFinite(x)) : [];
        if (vals.length) { return { values: dedupe(vals), method: 'symbolic' }; }
    } catch { /* fall through to numeric */ }
    const guess = f.vars.find(x => x.id === target)?.def || 1;
    for (const g of [guess, 1, 10, 0.1, 100, -1]) {
        const root = newton(fast, `(${sub(lhs)})-(${sub(rhs)})`, target, g);
        if (root !== undefined) { return { values: [root], method: 'numeric' }; }
    }
    return { values: [], method: 'numeric', error: 'No solution found for these inputs.' };
}

const dedupe = (a: number[]) => a.filter((x, i) => a.findIndex(y => Math.abs(y - x) <= 1e-12 * Math.max(1, Math.abs(x))) === i);

/** Ranked search over names, categories, keywords and plain-English phrasings. */
export function searchFormulas(q: string, list: Formula[] = FORMULAS): Formula[] {
    const words = q.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 1 && !STOP.has(w));
    if (!words.length) { return list; }
    const scored = list.map(f => {
        const hay = [f.name, f.cat, ...f.kw, ...f.vars.map(x => x.name)].join(' ').toLowerCase();
        let s = 0;
        for (const w of words) {
            if (f.name.toLowerCase().includes(w)) { s += 5; }
            if (f.kw.some(k => k.includes(w))) { s += 3; }
            if (hay.includes(w)) { s += 1; } else if (w.length > 4 && hay.includes(w.slice(0, -1))) { s += 1; }
        }
        if (f.kw.some(k => q.toLowerCase().includes(k)) || q.toLowerCase().includes(f.name.toLowerCase())) { s += 8; }
        return { f, s };
    });
    return scored.filter(x => x.s > 0).sort((a, b) => b.s - a.s).map(x => x.f);
}
const STOP = new Set(['the', 'how', 'much', 'what', 'my', 'is', 'of', 'a', 'to', 'in', 'for', 'and', 'can', 'do', 'does', 'an', 'it', 'be', 'needs', 'need', 'many']);

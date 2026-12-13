import * as React from '@theia/core/shared/react';
import { Calculator, CalcResult, bases } from '../../common/math/calc.js';
import { Card, MathStore, Seg, Tex } from './ui.js';

const EXAMPLES: [string, string][] = [
    ['sin(pi/4) * sqrt(144)', 'exact + decimal'],
    ['5 kg * 9.81 m/s^2 to N', 'units'],
    ['diff(x^3 * sin(x), x)', 'derivative'],
    ['integrate(x^2, x, 0, 3)', 'definite integral'],
    ['solve(x^2 - 5x + 6, x)', 'exact roots'],
    ['nsolve(cos(x) = x, x, 1)', 'numeric root'],
    ['limit(sin(x)/x, x, 0)', 'limit'],
    ['taylor(e^x, x, 0, 5)', 'series'],
    ['det([1, 2; 3, 4])', 'matrix'],
    ['combinations(52, 5)', 'counting']
];

const KEYS: string[][] = [
    ['sin(', 'cos(', 'tan(', 'ln(', 'log10(', '^', 'sqrt('],
    ['asin(', 'acos(', 'atan(', 'exp(', 'abs(', '!', 'pi'],
    ['(', ')', ',', '=', 'e', 'ans', 'i']
];

interface Entry { input: string; r: CalcResult }

export function CalcView({ calc, store }: { calc: Calculator; store: MathStore }): React.ReactElement {
    const [entries, setEntries] = React.useState<Entry[]>(() => {
        // Replay saved inputs so variables come back exactly as they were defined.
        const saved = store.get<string[]>('calc.history', []);
        calc.settings.angle = store.get('calc.angle', 'rad');
        calc.settings.digits = store.get('calc.digits', 12);
        return saved.map(input => ({ input, r: calc.evaluate(input) }));
    });
    const [line, setLine] = React.useState('');
    const [cursor, setCursor] = React.useState(-1);
    const [angle, setAngle] = React.useState(calc.settings.angle);
    const [digits, setDigits] = React.useState(calc.settings.digits);
    const [keys, setKeys] = React.useState(store.get('calc.keys', false));
    const input = React.useRef<HTMLInputElement>(null);
    const list = React.useRef<HTMLDivElement>(null);

    React.useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [entries.length]);
    React.useEffect(() => { input.current?.focus(); }, []);

    const persist = (e: Entry[]) => store.set('calc.history', e.slice(-200).map(x => x.input));
    const run = (text = line) => {
        if (!text.trim()) { return; }
        const next = [...entries, { input: text, r: calc.evaluate(text) }];
        setEntries(next); persist(next); setLine(''); setCursor(-1);
    };
    const insert = (s: string) => {
        const el = input.current; if (!el) { setLine(l => l + s); return; }
        const a = el.selectionStart ?? line.length, b = el.selectionEnd ?? line.length;
        const v = line.slice(0, a) + s + line.slice(b);
        setLine(v);
        requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + s.length, a + s.length); });
    };
    const reset = () => { calc.vars.clear(); setEntries([]); persist([]); };
    const setAng = (a: 'rad' | 'deg') => { calc.settings.angle = a; setAngle(a); store.set('calc.angle', a); };
    const setDig = (d: number) => { calc.settings.digits = d; setDigits(d); store.set('calc.digits', d); };

    const vars = [...calc.vars.entries()].filter(([k]) => k !== 'ans');
    const last = [...entries].reverse().find(e => e.r.value !== undefined);
    const b = last?.r.value !== undefined ? bases(last.r.value) : undefined;

    return <div className='mx-calc'>
        <div className='mx-calc-main'>
            <div className='mx-calc-list' ref={list}>
                {!entries.length && <div className='mx-calc-empty'>
                    <p>Type an expression and press Enter. Numbers use 64-digit precision; exact forms appear when the symbolic engine finds one.</p>
                    <div className='mx-chips'>{EXAMPLES.map(([e, l]) => <button key={e} className='mx-chip' onClick={() => run(e)} title={e}><code>{e}</code><span>{l}</span></button>)}</div>
                </div>}
                {entries.map((e, i) => <div key={i} className={'mx-entry' + (e.r.kind === 'error' ? ' mx-entry-err' : '')}>
                    <button className='mx-entry-in' onClick={() => { setLine(e.input); input.current?.focus(); }} title='Edit this line'>
                        {e.r.inputLatex && e.r.kind !== 'error' ? <Tex tex={e.r.inputLatex} /> : <code>{e.input}</code>}
                    </button>
                    {e.r.kind === 'error'
                        ? <div className='mx-entry-error'>{e.r.error}</div>
                        : <div className='mx-entry-out'>
                            {e.r.kind === 'symbolic' && e.r.latex ? <Tex tex={e.r.latex} block /> : <span className='mx-entry-val'>{e.r.assigned ? `${e.r.assigned} = ` : '= '}{e.r.display}</span>}
                            {e.r.exact && <span className='mx-entry-exact' title='Exact form'>exact <code>{e.r.exact}</code></span>}
                            <span className='mx-entry-meta'>
                                {e.r.engine === 'symbolic' ? 'symbolic' : e.r.exact ? 'numeric · exact form available' : 'numeric'}
                                {e.r.note && ' · ' + e.r.note}
                            </span>
                        </div>}
                </div>)}
            </div>
            <div className='mx-calc-input'>
                <span className='mx-prompt'>›</span>
                <input ref={input} value={line} spellCheck={false} placeholder='e.g.  r = 0.05   ·   1000 * (1 + r)^10   ·   solve(x^2 = 2, x)'
                    onChange={e => setLine(e.target.value)}
                    onKeyDown={e => {
                        if (e.key === 'Enter') { e.preventDefault(); run(); }
                        else if (e.key === 'ArrowUp' && entries.length) { e.preventDefault(); const c = cursor < 0 ? entries.length - 1 : Math.max(0, cursor - 1); setCursor(c); setLine(entries[c].input); }
                        else if (e.key === 'ArrowDown' && cursor >= 0) { e.preventDefault(); const c = cursor + 1; if (c >= entries.length) { setCursor(-1); setLine(''); } else { setCursor(c); setLine(entries[c].input); } }
                        else if (e.key === 'Escape') { setLine(''); setCursor(-1); }
                    }} />
                <button className='mx-btn mx-primary' onClick={() => run()}>Evaluate</button>
            </div>
            {keys && <div className='mx-keypad'>{KEYS.map((row, i) => <div key={i}>{row.map(k => <button key={k} onClick={() => insert(k)}>{k.replace('(', '')}</button>)}</div>)}</div>}
        </div>
        <aside className='mx-calc-side'>
            <Card title='Mode'>
                <div className='mx-row'><span className='mx-dim'>Angles</span><Seg value={angle} options={[{ value: 'rad', label: 'RAD' }, { value: 'deg', label: 'DEG' }]} onChange={setAng} /></div>
                <div className='mx-row'><span className='mx-dim'>Digits</span><Seg value={String(digits)} options={['8', '12', '20', '40'].map(d => ({ value: d, label: d }))} onChange={d => setDig(Number(d))} /></div>
                <div className='mx-row'><span className='mx-dim'>Keypad</span><Seg value={keys ? 'on' : 'off'} options={[{ value: 'off', label: 'Off' }, { value: 'on', label: 'On' }]} onChange={v => { setKeys(v === 'on'); store.set('calc.keys', v === 'on'); }} /></div>
            </Card>
            <Card title='Variables' actions={entries.length ? <button className='mx-link' onClick={reset}>Clear all</button> : undefined}>
                {vars.length ? <table className='mx-vars'><tbody>{vars.map(([k, v]) => <tr key={k} onClick={() => insert(k)}><td>{k}</td><td>{calc.num.format(v as never, { precision: 8 })}</td></tr>)}</tbody></table>
                    : <p className='mx-dim mx-small'>Assign with <code>name = value</code>. Functions too: <code>f(x) = x^2</code>.</p>}
            </Card>
            {b && <Card title='Programmer' sub={`of ${b.dec}`}>
                <table className='mx-vars'><tbody>
                    <tr><td>HEX</td><td>{b.hex}</td></tr><tr><td>BIN</td><td>{b.bin}</td></tr><tr><td>OCT</td><td>{b.oct}</td></tr>
                </tbody></table>
            </Card>}
            <Card title='Reference'>
                <ul className='mx-ref'>
                    <li><code>diff(f, x)</code> · <code>integrate(f, x[, a, b])</code></li>
                    <li><code>solve(eq, x)</code> exact · <code>nsolve(eq, x, guess)</code></li>
                    <li><code>limit(f, x, a)</code> · <code>taylor(f, x, a, n)</code></li>
                    <li><code>simplify</code> · <code>factor</code> · <code>expand</code> · <code>partfrac</code></li>
                    <li>Units: <code>60 mi/h to km/h</code>, <code>2 kWh to J</code></li>
                    <li>Matrices: <code>[1,2;3,4]</code>, <code>inv</code>, <code>det</code>, <code>eigs</code></li>
                    <li>Stats: <code>mean</code>, <code>std</code>, <code>median</code>, <code>combinations</code></li>
                </ul>
            </Card>
        </aside>
    </div>;
}

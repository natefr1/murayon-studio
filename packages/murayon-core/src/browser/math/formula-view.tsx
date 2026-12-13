import * as React from '@theia/core/shared/react';
import { CATEGORIES, FORMULAS, searchFormulas, solveFor } from '../../common/math/formulas.js';
import { Card, MathStore, Num, Stat, Tex, fmt, useStored } from './ui.js';

export function FormulaView({ store }: { store: MathStore }): React.ReactElement {
    const [q, setQ] = useStored(store, 'f.q', '');
    const [cat, setCat] = useStored(store, 'f.cat', '');
    const [sel, setSel] = useStored(store, 'f.sel', 'compound');
    const [vals, setVals] = useStored<Record<string, Record<string, number>>>(store, 'f.vals', {});
    const [target, setTarget] = useStored<Record<string, string>>(store, 'f.target', {});
    const list = React.useMemo(() => searchFormulas(q).filter(f => !cat || f.cat === cat), [q, cat]);
    const f = FORMULAS.find(x => x.id === sel) ?? FORMULAS[0];
    const t = target[f.id] ?? f.vars[0].id;
    const known = Object.fromEntries(f.vars.map(v => [v.id, vals[f.id]?.[v.id] ?? v.def]));
    const res = React.useMemo(() => { try { return solveFor(f, t, known); } catch (e) { return { values: [], method: 'numeric' as const, error: (e as Error).message }; } }, [f.id, t, JSON.stringify(known)]);
    const tv = f.vars.find(v => v.id === t)!;
    return <div className='mx-formulas'>
        <aside className='mx-f-side'>
            <input className='mx-search' value={q} spellCheck={false} placeholder='Search: "monthly payment", "motor power", "position size"…' onChange={e => setQ(e.target.value)} />
            <div className='mx-presets'>
                <button className={'mx-chip mx-chip-s' + (!cat ? ' mx-on' : '')} onClick={() => setCat('')}>All</button>
                {CATEGORIES.map(c => <button key={c} className={'mx-chip mx-chip-s' + (cat === c ? ' mx-on' : '')} onClick={() => setCat(c)}>{c}</button>)}
            </div>
            <div className='mx-f-list'>
                {list.map(x => <button key={x.id} className={'mx-f-item' + (x.id === f.id ? ' mx-on' : '')} onClick={() => setSel(x.id)}>
                    <span>{x.name}</span><em>{x.cat}</em>
                </button>)}
                {!list.length && <p className='mx-dim mx-small'>No formula matches. Try other words, or write it yourself in the Calculator with solve().</p>}
            </div>
        </aside>
        <div className='mx-col'>
            <Card title={f.name} sub={f.cat}>
                <div className='mx-f-tex'><Tex tex={f.tex} block /></div>
                <div className='mx-row'><span className='mx-dim'>Solve for</span>
                    <div className='mx-seg'>{f.vars.map(v => <button key={v.id} className={v.id === t ? 'mx-on' : ''} onClick={() => setTarget({ ...target, [f.id]: v.id })} title={v.name}><Tex tex={v.sym} /></button>)}</div>
                </div>
                <div className='mx-grid2'>
                    {f.vars.filter(v => v.id !== t).map(v => <Num key={v.id} label={`${v.name}`} unit={v.unit} value={known[v.id]}
                        onChange={n => setVals({ ...vals, [f.id]: { ...known, [v.id]: n } })} />)}
                </div>
            </Card>
            <Card>
                {res.values.length ? <div className='mx-stats'>
                    {res.values.map((v, i) => <Stat key={i} label={tv.name + (res.values.length > 1 ? ` (solution ${i + 1})` : '')} value={`${fmt(v, 10)}${tv.unit ? ' ' + tv.unit : ''}`} tone='acc'
                        sub={res.method === 'symbolic' ? 'solved exactly, then evaluated' : 'numerical solution (Newton\'s method)'} />)}
                </div> : <p className='mx-err'>{res.error ?? 'No solution for these inputs.'}</p>}
                {f.assume && <p className='mx-small mx-dim'>Assumes: {f.assume}</p>}
            </Card>
        </div>
    </div>;
}

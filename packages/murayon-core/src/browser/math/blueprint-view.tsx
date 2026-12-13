import * as React from '@theia/core/shared/react';
import {
    ReactFlow, ReactFlowProvider, Background, Controls, MiniMap, Handle, Position, addEdge, useNodesState, useEdgesState,
    useReactFlow, useUpdateNodeInternals, useNodesInitialized, type Node, type Edge, type NodeProps, type Connection
} from '@xyflow/react';
import { BP_DEFS, BpData, BpEval, BpGraph, bpDef, evaluate, sampleGraph, simplifyEquation, toEquation } from '../../common/math/blueprint.js';
import { FORMULAS } from '../../common/math/formulas.js';
import { MathStore, fmt, uid, useStored } from './ui.js';

type FlowNode = Node<BpData & { kind: string }>;

const toFlow = (g: BpGraph): { nodes: FlowNode[]; edges: Edge[] } => ({
    nodes: g.nodes.map(n => ({ id: n.id, type: 'bp', position: { x: n.x, y: n.y }, data: { ...n.data, kind: n.type } })),
    edges: g.edges.map(e => ({ ...e, className: 'mx-edge' }))
});
const fromFlow = (nodes: FlowNode[], edges: Edge[]): BpGraph => ({
    nodes: nodes.map(n => { const { kind, ...data } = n.data; return { id: n.id, type: kind, x: Math.round(n.position.x), y: Math.round(n.position.y), data }; }),
    edges: edges.map(e => ({ id: e.id, source: e.source, sourceHandle: e.sourceHandle ?? 'y', target: e.target, targetHandle: e.targetHandle ?? 'x' }))
});

interface Ctx { ev: BpEval; edges: Edge[]; patch(id: string, p: Partial<BpData>): void }
const EvalCtx = React.createContext<Ctx | undefined>(undefined);

function BpNodeView({ id, data, selected }: NodeProps<FlowNode>): React.ReactElement {
    const ctx = React.useContext(EvalCtx)!;
    const def = bpDef(data.kind);
    const update = useUpdateNodeInternals();
    const ins = def?.inputs(data) ?? [], outs = def?.outputs(data) ?? [];
    const sig = ins.map(p => p.id).join(',') + '|' + outs.map(p => p.id).join(',');
    React.useEffect(() => { update(id); }, [sig]);
    if (!def) { return <div className='mx-bp-node mx-bp-err'>Unknown node {data.kind}</div>; }
    const vals = ctx.ev.values.get(id), err = ctx.ev.errors.get(id);
    const connected = (port: string) => ctx.edges.some(e => e.target === id && e.targetHandle === port);
    const setParam = (k: string, v: unknown) => ctx.patch(id, { [k]: v });
    return <div className={`mx-bp-node mx-bp-${def.cat.toLowerCase()}` + (selected ? ' mx-sel' : '') + (err ? ' mx-bp-has-err' : '')}>
        <div className='mx-bp-head'><span>{data.kind === 'display' ? String(data.name || def.label) : def.label}</span><em>{def.cat}</em></div>
        {data.kind === 'display'
            ? <div className='mx-bp-display'>{err ? '—' : fmt(vals?.x ?? NaN, 10)}</div>
            : null}
        {(def.params ?? []).map(p => {
            const v = data[p.id] ?? p.def;
            if (data.kind === 'slider' && p.id === 'value') {
                const min = Number(data.min ?? 0), max = Number(data.max ?? 10), step = Number(data.step ?? 0.1);
                return <div key={p.id} className='mx-bp-slider nodrag'>
                    <input type='range' min={min} max={max} step={step} value={Number(v)} onChange={e => setParam('value', Number(e.target.value))} />
                    <code>{fmt(Number(v), 6)}</code>
                </div>;
            }
            if (data.kind === 'formula' && p.id === 'target') {
                const f = FORMULAS.find(x => x.id === data.formula);
                return <label key={p.id} className='mx-bp-param nodrag'><span>{p.label}</span>
                    <select value={String(v || f?.vars[0].id || '')} onChange={e => ctx.patch(id, { target: e.target.value })}>
                        {(f?.vars ?? []).map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
                    </select></label>;
            }
            if (data.kind === 'slider' && p.id !== 'name') {
                if (p.id !== 'min') { return null; }
                return <div key='range' className='mx-bp-param mx-bp-mini nodrag'><span>Range</span>
                    {(['min', 'max', 'step'] as const).map(k => <input key={k} title={k} value={String(data[k] ?? '')}
                        onChange={e => { const n = Number(e.target.value); if (Number.isFinite(n) && e.target.value.trim() !== '') { setParam(k, n); } }} />)}
                </div>;
            }
            return <label key={p.id} className='mx-bp-param nodrag'><span>{p.label}</span>
                {p.kind === 'select'
                    ? <select value={String(v)} onChange={e => ctx.patch(id, { [p.id]: e.target.value, ...(p.id === 'formula' ? { target: '', inputs: {} } : {}) })}>{p.options!.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                    : <input value={String(v)} spellCheck={false} onChange={e => setParam(p.id, p.kind === 'number' ? (Number.isFinite(Number(e.target.value)) ? Number(e.target.value) : v) : e.target.value)} />}
            </label>;
        })}
        <div className='mx-bp-ports'>
            <div className='mx-bp-ins'>{ins.map(p => <div key={p.id} className='mx-bp-port'>
                <Handle type='target' position={Position.Left} id={p.id} className='mx-bp-handle' />
                <span className='mx-bp-port-label'>{p.label}</span>
                {!connected(p.id) && data.kind !== 'display' && <input className='mx-bp-inline nodrag' value={String(data.inputs?.[p.id] ?? p.def ?? 0)}
                    onChange={e => { const n = Number(e.target.value); if (Number.isFinite(n) && e.target.value.trim() !== '') { ctx.patch(id, { inputs: { ...(data.inputs ?? {}), [p.id]: n } }); } }} />}
            </div>)}</div>
            <div className='mx-bp-outs'>{outs.map(p => <div key={p.id} className='mx-bp-port mx-bp-out'>
                <span className='mx-bp-port-label'>{p.label}</span>
                <code>{err ? '—' : fmt(vals?.[p.id] ?? NaN, 6)}</code>
                <Handle type='source' position={Position.Right} id={p.id} className='mx-bp-handle' />
            </div>)}</div>
        </div>
        {err && <div className='mx-bp-error'>{err}</div>}
    </div>;
}

const nodeTypes = { bp: BpNodeView };

function Editor({ store }: { store: MathStore }): React.ReactElement {
    const initial = React.useMemo(() => toFlow(store.get<BpGraph>('bp.graph', sampleGraph())), []);
    const [nodes, setNodes, onNodesChange] = useNodesState<FlowNode>(initial.nodes);
    const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(initial.edges);
    const [saved, setSaved] = useStored<Record<string, BpGraph>>(store, 'bp.saved', {});
    const [name, setName] = useStored(store, 'bp.name', 'Untitled');
    const [filter, setFilter] = React.useState('');
    const [eq, setEq] = React.useState<{ text?: string; error?: string }>();
    const flow = useReactFlow();
    const cache = React.useRef(new Map<string, { key: string; out: Record<string, number> }>());

    const inited = useNodesInitialized();
    const fitted = React.useRef(false);
    React.useEffect(() => {
        if (inited && !fitted.current) { fitted.current = true; requestAnimationFrame(() => flow.fitView({ padding: 0.15, maxZoom: 1 })); }
    }, [inited]);

    const graph = React.useMemo(() => fromFlow(nodes, edges), [nodes, edges]);
    const ev = React.useMemo(() => evaluate({ nodes: graph.nodes, edges: graph.edges }, cache.current), [JSON.stringify(graph.nodes.map(n => [n.id, n.type, n.data])), JSON.stringify(graph.edges)]);
    React.useEffect(() => { const t = setTimeout(() => store.set('bp.graph', graph), 300); return () => clearTimeout(t); }, [graph]);

    const patch = React.useCallback((id: string, p: Partial<BpData>) => setNodes(ns => ns.map(n => n.id === id ? { ...n, data: { ...n.data, ...p } } : n)), []);
    const ctx = React.useMemo(() => ({ ev, edges, patch }), [ev, edges, patch]);

    const onConnect = React.useCallback((c: Connection) => setEdges(es => addEdge({ ...c, id: uid(), className: 'mx-edge' },
        es.filter(e => !(e.target === c.target && e.targetHandle === c.targetHandle)))), []);
    const add = (type: string) => {
        const def = bpDef(type)!;
        const vp = flow.screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
        const data: BpData & { kind: string } = { kind: type };
        for (const p of def.params ?? []) { data[p.id] = p.def; }
        setNodes(ns => [...ns.map(n => ({ ...n, selected: false })), { id: uid(), type: 'bp', position: { x: vp.x - 100 + Math.random() * 40, y: vp.y - 60 + Math.random() * 40 }, data, selected: true }]);
    };
    const load = (g: BpGraph, n: string) => { const f = toFlow(g); setNodes(f.nodes); setEdges(f.edges); setName(n); setEq(undefined); requestAnimationFrame(() => flow.fitView({ padding: 0.2 })); };
    const selected = nodes.find(n => n.selected);
    const exportEq = () => {
        if (!selected) { setEq({ error: 'Select a node first.' }); return; }
        try { const t = toEquation(graph, selected.id); setEq({ text: simplifyEquation(t) }); } catch (e) { setEq({ error: (e as Error).message }); }
    };
    const cats = [...new Set(BP_DEFS.map(d => d.cat))];
    const shown = BP_DEFS.filter(d => !filter || (d.label + ' ' + d.cat + ' ' + d.help).toLowerCase().includes(filter.toLowerCase()));
    const dark = !document.body.classList.contains('theia-light');

    return <div className='mx-bp'>
        <aside className='mx-bp-palette'>
            <input className='mx-search' placeholder='Find a node…' value={filter} onChange={e => setFilter(e.target.value)} />
            {cats.map(c => { const ds = shown.filter(d => d.cat === c); return ds.length ? <div key={c} className='mx-bp-cat'>
                <h4>{c}</h4>
                {ds.map(d => <button key={d.type} className='mx-bp-add' onClick={() => add(d.type)} title={d.help}><span>{d.label}</span><em>{d.help}</em></button>)}
            </div> : null; })}
        </aside>
        <div className='mx-bp-main'>
            <div className='mx-bp-bar'>
                <input className='mx-bp-name' value={name} onChange={e => setName(e.target.value)} title='Blueprint name' />
                <button className='mx-btn mx-primary' onClick={() => setSaved({ ...saved, [name]: graph })}>Save</button>
                <select className='mx-btn' value='' onChange={e => { const g = saved[e.target.value]; if (g) { load(g, e.target.value); } }}>
                    <option value=''>Open saved…</option>
                    {Object.keys(saved).map(k => <option key={k} value={k}>{k}</option>)}
                </select>
                {saved[name] && <button className='mx-btn' onClick={() => { const s = { ...saved }; delete s[name]; setSaved(s); }}>Delete saved</button>}
                <span className='mx-flex' />
                <button className='mx-btn' onClick={exportEq} title='Write the selected node as one equation'>As equation</button>
                <button className='mx-btn' onClick={() => load(sampleGraph(), 'Trading model')}>Example</button>
                <button className='mx-btn' onClick={() => load({ nodes: [], edges: [] }, 'Untitled')}>New</button>
            </div>
            {eq && <div className={'mx-bp-eq' + (eq.error ? ' mx-err' : '')}>
                {eq.text ? <><span className='mx-dim'>Equation</span><code>{eq.text}</code></> : eq.error}
                <button className='mx-x' onClick={() => setEq(undefined)}>×</button>
            </div>}
            <div className='mx-bp-canvas'>
                <EvalCtx.Provider value={ctx}>
                    <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect}
                        forceColorMode={dark ? 'dark' : 'light'} fitView fitViewOptions={{ padding: 0.15, maxZoom: 1 }} minZoom={0.2} maxZoom={2} deleteKeyCode={['Delete', 'Backspace']} proOptions={{ hideAttribution: true }}>
                        <Background gap={24} size={1} />
                        <Controls showInteractive={false} />
                        <MiniMap pannable zoomable />
                    </ReactFlow>
                </EvalCtx.Provider>
                {!nodes.length && <div className='mx-bp-empty'>Add nodes from the left, then drag from an output dot to an input dot to connect them.</div>}
            </div>
        </div>
    </div>;
}

export function BlueprintView({ store }: { store: MathStore }): React.ReactElement {
    return <ReactFlowProvider><Editor store={store} /></ReactFlowProvider>;
}

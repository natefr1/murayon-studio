import 'katex/dist/katex.min.css';
import '@xyflow/react/dist/style.css';
import '../../../src/browser/style/math.css';

import * as React from '@theia/core/shared/react';
import { ReactNode } from '@theia/core/shared/react';
import { injectable, inject, postConstruct } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { codicon } from '@theia/core/lib/browser/widgets/widget';
import { StorageService } from '@theia/core/lib/browser/storage-service';
import { Calculator } from '../../common/math/calc.js';
import { Glyph } from '../glyphs.js';
import { Mark } from '../brand.js';
import { MathStore } from './ui.js';
import { CalcView } from './calc-view.js';
import { GraphView } from './graph-view.js';
import { FinanceView } from './finance-view.js';
import { ProbView } from './prob-view.js';
import { FormulaView } from './formula-view.js';
import { BlueprintView } from './blueprint-view.js';

export const MATH_ID = 'murayon.math';
const KEY = 'murayon.math.state';

type Section = 'calc' | 'blueprint' | 'graph' | 'finance' | 'prob' | 'formulas';

const SECTIONS: { id: Section; label: string; sub: string; icon: React.ReactElement }[] = [
    { id: 'calc', label: 'Calculator', sub: 'Scientific, symbolic, units', icon: <svg viewBox='0 0 24 24'><rect x='5' y='3' width='14' height='18' rx='2' /><path d='M8 7h8M8 12h2M12 12h2M16 12h0M8 16h2M12 16h2' /></svg> },
    { id: 'blueprint', label: 'Blueprint', sub: 'Live node calculators', icon: <svg viewBox='0 0 24 24'><rect x='3' y='4' width='7' height='6' rx='1.5' /><rect x='14' y='14' width='7' height='6' rx='1.5' /><path d='M10 7h3a2 2 0 0 1 2 2v5' /></svg> },
    { id: 'graph', label: 'Graph', sub: 'Plot, trace, roots', icon: <svg viewBox='0 0 24 24'><path d='M4 4v16h16' /><path d='M6 16c3-8 5-8 7-3s4 2 6-6' /></svg> },
    { id: 'finance', label: 'Finance', sub: 'Futures, stocks, growth', icon: <svg viewBox='0 0 24 24'><path d='M4 19l5-6 4 3 7-9' /><path d='M15 7h5v5' /></svg> },
    { id: 'prob', label: 'Probability', sub: 'Distributions, Monte Carlo', icon: <svg viewBox='0 0 24 24'><path d='M3 19h18' /><path d='M4 19c3 0 4-12 8-12s5 12 8 12' /></svg> },
    { id: 'formulas', label: 'Formulas', sub: 'Search, solve for any variable', icon: <svg viewBox='0 0 24 24'><path d='M15 4c-2 0-2.5 1.5-3 4l-2 9c-.5 2.5-1 3-3 3' /><path d='M8 10h7' /></svg> }
];

/**
 * MURAYON Mathematics: calculator, live node blueprints, graphing, finance,
 * probability and a formula library, in one main-area view. All computation
 * runs locally in this window.
 */
@injectable()
export class MathWidget extends ReactWidget {
    @inject(StorageService) protected storage!: StorageService;

    private section: Section = 'calc';
    private state: Record<string, unknown> = {};
    private ready = false;
    private saveTimer: ReturnType<typeof setTimeout> | undefined;
    private readonly calc = new Calculator();

    private readonly store: MathStore = {
        get: <T,>(k: string, def: T): T => (k in this.state ? this.state[k] as T : def),
        set: (k: string, v: unknown) => {
            this.state[k] = v;
            clearTimeout(this.saveTimer);
            this.saveTimer = setTimeout(() => this.storage.setData(KEY, this.state), 400);
        }
    };

    @postConstruct()
    protected init(): void {
        this.id = MATH_ID;
        this.title.label = 'Mathematics';
        this.title.caption = 'MURAYON Mathematics';
        this.title.iconClass = codicon('symbol-operator');
        this.title.closable = true;
        this.addClass('mx-root');
        this.node.tabIndex = -1;
        this.storage.getData<Record<string, unknown>>(KEY, {}).then(s => {
            this.state = s ?? {};
            this.section = (this.state.section as Section) ?? 'calc';
            this.ready = true;
            this.update();
        });
    }

    open(section: Section): void {
        this.section = section; this.store.set('section', section); this.update();
    }

    protected render(): ReactNode {
        if (!this.ready) { return null; }
        const s = this.section;
        const cur = SECTIONS.find(x => x.id === s)!;
        return <div className='mx-app'>
            <nav className='mx-nav'>
                <div className='mx-brand'>
                    <span className='mx-brand-glyph'><Glyph id='math' size={26} /></span>
                    <div><div className='mx-brand-name'>MURAYON</div><div className='mx-brand-sub'>MATHEMATICS</div></div>
                </div>
                {SECTIONS.map(x => <button key={x.id} className={'mx-nav-item' + (x.id === s ? ' mx-on' : '')} onClick={() => this.open(x.id)}>
                    <span className='mx-nav-icon'>{x.icon}</span>
                    <span className='mx-nav-text'><span>{x.label}</span><em>{x.sub}</em></span>
                </button>)}
                <div className='mx-nav-foot'><Mark size={14} /><span>Runs locally · MK1</span></div>
            </nav>
            <main className={'mx-content mx-content-' + s}>
                {s !== 'blueprint' && s !== 'graph' && <header className='mx-head'><h2>{cur.label}</h2><p>{cur.sub}</p></header>}
                {s === 'calc' && <CalcView calc={this.calc} store={this.store} />}
                {s === 'blueprint' && <BlueprintView store={this.store} />}
                {s === 'graph' && <GraphView store={this.store} />}
                {s === 'finance' && <FinanceView store={this.store} />}
                {s === 'prob' && <ProbView store={this.store} />}
                {s === 'formulas' && <FormulaView store={this.store} />}
            </main>
        </div>;
    }
}

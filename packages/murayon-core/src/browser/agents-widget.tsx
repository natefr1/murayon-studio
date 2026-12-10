import React from '@theia/core/shared/react';
import { injectable, postConstruct } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { codicon } from '@theia/core/lib/browser/widgets/widget';
import { AGENTS, CONFIRM_ALWAYS } from '../common/agents.js';

export const AGENTS_ID = 'murayon.agents';

/**
 * Right-sidebar agent panel. Phase 1 defines the integration contract only:
 * no model is called, nothing is generated, and each agent reports its real
 * connection state ("not connected").
 */
@injectable()
export class AgentsWidget extends ReactWidget {
    @postConstruct()
    protected init(): void {
        this.id = AGENTS_ID;
        this.title.label = 'Agents';
        this.title.caption = 'AI agents (not connected)';
        this.title.iconClass = codicon('comment-discussion');
        this.title.closable = true;
        this.addClass('mu-agents');
        this.update();
    }

    protected render(): React.ReactNode {
        return <div className='mu-ws'>
            <div className='mu-section-label'>Agents</div>
            {AGENTS.map(a => <div key={a.id} className='mu-agent'>
                <div className='mu-agent-row'>
                    <span className='mu-agent-name'>{a.name}</span>
                    <span className='mu-pill mu-pill-planned'>Not connected</span>
                </div>
                <div className='mu-agent-role'>{a.role}</div>
            </div>)}
            <div className='mu-note'>
                The agent interface (endpoints, permission scopes, audit log) is defined in
                <code> @murayon/core/common/agents</code>. Endpoint adapters for OpenAI-compatible
                APIs and MCP arrive in roadmap phase 6. No AI output is produced in this build.
            </div>
            <div className='mu-section-label'>Always requires your confirmation</div>
            <ul className='mu-caps'>{CONFIRM_ALWAYS.map(s => <li key={s} className='mu-cap'><code>{s}</code></li>)}</ul>
        </div>;
    }
}

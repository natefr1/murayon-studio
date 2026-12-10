import React from '@theia/core/shared/react';
import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { codicon } from '@theia/core/lib/browser/widgets/widget';
import { ChatMsg, TutorMode } from '../common/run-protocol.js';
import { AcademyState } from './state.js';
import { AcademyNav, TUTOR_ID } from './nav.js';
import { Btn, Md } from './ui.js';

const MODES: [TutorMode, string][] = [
    ['socratic', 'Socratic'], ['teacher', 'Teacher'], ['reviewer', 'Code reviewer'], ['debug', 'Debugging mentor'], ['architect', 'Architect'],
    ['interviewer', 'Interviewer'], ['docs', 'Documentation'], ['research', 'Research mentor'], ['career', 'Career mentor'], ['examiner', 'Examiner (off)']
];

/** AI tutor chat. Context (lesson, exercise, code, last results) is attached by whoever opens it. */
@injectable()
export class TutorWidget extends ReactWidget {
    @inject(AcademyState) protected s!: AcademyState;
    @inject(AcademyNav) protected nav!: AcademyNav;

    private mode: TutorMode = 'socratic';
    private msgs: ChatMsg[] = [];
    private context = '';
    private draft = '';
    private busy = false;

    @postConstruct()
    protected init(): void {
        this.id = TUTOR_ID;
        this.title.label = 'Tutor';
        this.title.caption = 'AI Tutor';
        this.title.iconClass = codicon('comment-discussion');
        this.title.closable = true;
        this.addClass('acad');
        this.addClass('acad-tutor');
        this.update();
    }

    start(mode?: TutorMode, prompt?: string, context?: string): void {
        if (mode) { this.mode = mode; }
        if (context !== undefined) { this.context = context; this.msgs = []; }
        if (prompt) { this.msgs = []; this.send(prompt); }
        this.update();
    }

    private async send(text: string): Promise<void> {
        if (!text.trim() || this.busy) { return; }
        this.msgs = [...this.msgs, { role: 'user', content: text.trim() }];
        this.draft = ''; this.busy = true; this.update();
        const r = await this.s.svc.chat(this.mode, this.msgs, this.context);
        this.msgs = [...this.msgs, { role: 'assistant', content: r.text }];
        this.busy = false; this.update();
        this.node.querySelector('.acad-chat')?.scrollTo({ top: 1e9 });
    }

    protected render(): React.ReactNode {
        return <div className='acad-tutor-in'>
            <div className='acad-tutor-head'>
                <select value={this.mode} onChange={e => { this.mode = e.target.value as TutorMode; this.update(); }}>
                    {MODES.map(([m, n]) => <option key={m} value={m}>{n}</option>)}
                </select>
                <Btn kind='ghost' onClick={() => { this.msgs = []; this.update(); }}>New chat</Btn>
            </div>
            {this.context && <div className='acad-muted acad-tutor-ctx'>Context attached: {this.context.split('\n')[0]}</div>}
            <div className='acad-chat'>
                {!this.msgs.length && <div className='acad-muted acad-pad'>Ask about the current lesson or your code. In Socratic and Debugging modes the tutor guides you instead of handing over answers.</div>}
                {this.msgs.map((m, i) => <div key={i} className={`acad-msg ${m.role}`}><Md src={m.content} /></div>)}
                {this.busy && <div className='acad-msg assistant acad-muted'>Thinking…</div>}
            </div>
            <div className='acad-chat-in'>
                <textarea value={this.draft} placeholder='Ask the tutor… (Ctrl+Enter to send)' rows={3}
                    onChange={e => { this.draft = e.target.value; this.update(); }}
                    onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { this.send(this.draft); } }} />
                <Btn disabled={this.busy || !this.draft.trim()} onClick={() => this.send(this.draft)}>Send</Btn>
            </div>
        </div>;
    }
}

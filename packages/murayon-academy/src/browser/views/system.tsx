import React from '@theia/core/shared/react';
import { AiSettings, ContentUpdate, GhDevice, GhStatus } from '../../common/run-protocol.js';
import type { Ctx } from '../hub-widget.js';
import { Btn, Icon, Pill, Section } from '../ui.js';

export const ToolsView = ({ s }: Ctx) => {
    const [busy, setBusy] = React.useState(false);
    const [svl, setSvl] = React.useState('');
    React.useEffect(() => { s.svc.svlPath().then(p => setSvl(p ?? '')); }, []);
    const refresh = async () => { setBusy(true); await s.refreshTools(); setBusy(false); };
    return <div className='acad-page'>
        <header className='acad-page-head'><div><div className='acad-eyebrow'>CODE RUNS ON THIS PC</div><h1>Toolchains</h1></div>
            <Btn kind='secondary' onClick={refresh} disabled={busy}>{busy ? 'Checking…' : 'Re-check'}</Btn></header>
        <p className='acad-lead'>Each language uses the real compiler or runtime installed here. Copy an install command into a terminal (Terminal → New Terminal), then Re-check.</p>
        <div className='acad-tools'>{s.tools.map(t => <div key={t.id} className={`acad-tool ${t.found ? 'ok' : 'miss'}`}>
            <div className='acad-tool-head'>
                <Icon name={t.found ? 'pass-filled' : 'circle-large-outline'} />
                <b>{t.name}</b>
                {t.found ? <Pill kind='ok'>READY</Pill> : <Pill kind='warn'>MISSING</Pill>}
            </div>
            {t.found ? <div className='acad-muted'>{t.version} · <code>{t.bin}</code></div>
                : <div className='acad-install'><code>{t.install}</code><Btn kind='ghost' onClick={() => navigator.clipboard.writeText(t.install.split('   ')[0])}><Icon name='copy' /></Btn></div>}
            {t.note && <div className='acad-muted'>{t.note}</div>}
        </div>)}</div>
        <Section title='SVL toolchain'>
            <div className='acad-inline'>
                <label>Path to the SVL CLI <input value={svl} placeholder='C:\path\to\svl.exe' onChange={e => setSvl(e.target.value)} style={{ minWidth: 380 }} /></label>
                <Btn onClick={async () => { await s.svc.svlPath(svl.trim()); await s.refreshTools(); }}>Save</Btn>
            </div>
            <div className='acad-muted'>Exercises run <code>svl run &lt;file&gt;</code>. SVL lessons are published only after they pass against SVL 0.8.7.</div>
        </Section>
    </div>;
};

const PROVIDERS: { id: AiSettings['provider']; name: string; model: string; note: string }[] = [
    { id: 'groq', name: 'Groq (free tier)', model: 'llama-3.3-70b-versatile', note: 'Fast, free API key from console.groq.com.' },
    { id: 'gemini', name: 'Google Gemini (free Flash tier)', model: 'gemini-2.5-flash', note: 'Free key from aistudio.google.com.' },
    { id: 'ollama', name: 'Ollama (local, private)', model: 'qwen2.5-coder:7b', note: 'Runs on this PC; needs Ollama installed and a capable GPU.' },
    { id: 'custom', name: 'Custom OpenAI-compatible', model: '', note: 'Any /v1/chat/completions endpoint.' }
];

export const SettingsView = ({ s, nav }: Ctx) => {
    const [ai, setAi] = React.useState<AiSettings>({ provider: 'groq', model: PROVIDERS[0].model });
    const [hasKey, setHasKey] = React.useState(false);
    const [key, setKey] = React.useState('');
    const [gh, setGh] = React.useState<GhStatus>({ connected: false });
    const [cid, setCid] = React.useState('');
    const [dev, setDev] = React.useState<GhDevice>();
    const [cu, setCu] = React.useState<ContentUpdate>();
    const [note, setNote] = React.useState('');

    React.useEffect(() => {
        s.svc.aiStatus().then(r => { setAi(r.s); setHasKey(r.hasKey); });
        s.svc.ghStatus().then(g => { setGh(g); setCid(g.clientId ?? ''); });
    }, []);

    const saveAi = async () => {
        await s.svc.aiSet(ai, key || undefined);
        setKey(''); setHasKey((await s.svc.aiStatus()).hasKey); setNote('AI settings saved.');
    };

    const connect = async () => {
        try {
            const d = await s.svc.ghStart(cid.trim());
            setDev(d);
            nav.external(d.verifyUrl);
            const until = Date.now() + d.expiresIn * 1000;
            while (Date.now() < until) {
                await new Promise(r => setTimeout(r, (d.interval + 1) * 1000));
                const r = await s.svc.ghPoll(d.deviceCode);
                if (r.pending) { continue; }
                if (r.error) { nav.msg.error(r.error); break; }
                setGh(r); break;
            }
        } catch (e) { nav.msg.error((e as Error).message); }
        setDev(undefined);
    };

    const prov = PROVIDERS.find(p => p.id === ai.provider)!;
    return <div className='acad-page'>
        <header className='acad-page-head'><div><div className='acad-eyebrow'>LOCAL-FIRST · NO TELEMETRY</div><h1>Settings</h1></div></header>
        {note && <div className='acad-note'><Icon name='pass-filled' /> {note}</div>}

        <Section title='AI Tutor'>
            <div className='acad-form'>
                <label>Provider <select value={ai.provider} onChange={e => { const p = PROVIDERS.find(x => x.id === e.target.value)!; setAi({ provider: p.id, model: p.model }); }}>
                    {PROVIDERS.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
                <label>Model <input value={ai.model} onChange={e => setAi({ ...ai, model: e.target.value })} /></label>
                {ai.provider === 'custom' && <label>Base URL <input value={ai.baseUrl ?? ''} placeholder='https://…/v1' onChange={e => setAi({ ...ai, baseUrl: e.target.value })} /></label>}
                {ai.provider !== 'ollama' && <label>API key <input type='password' value={key} placeholder={hasKey ? 'Saved in the system keychain' : 'Paste key'} onChange={e => setKey(e.target.value)} /></label>}
                <div className='acad-muted'>{prov.note} Keys are stored in the OS keychain. Lessons, tests and grading never need AI.</div>
                <div><Btn onClick={saveAi}>Save</Btn></div>
            </div>
        </Section>

        <Section title='GitHub' right={gh.connected ? <Pill kind='ok'>CONNECTED</Pill> : <Pill kind='planned'>NOT CONNECTED</Pill>}>
            {gh.connected ? <div className='acad-inline'>
                <span>Signed in as <b>{gh.login}</b>. New project repos are private unless you untick Private.</span>
                <Btn kind='ghost' onClick={async () => { await s.svc.ghLogout(); setGh({ connected: false, clientId: cid }); }}>Disconnect</Btn>
            </div> : <div className='acad-form'>
                <div className='acad-muted'>One-time setup: on GitHub open Settings → Developer settings → OAuth Apps → New OAuth App (any homepage/callback URL, e.g. http://localhost), tick <b>Enable Device Flow</b>, and paste its Client ID here. No password is ever typed into the Academy.</div>
                <label>OAuth App Client ID <input value={cid} onChange={e => setCid(e.target.value)} placeholder='Ov23li…' /></label>
                {dev ? <div className='acad-device'>Enter this code on GitHub: <span className='acad-device-code'>{dev.userCode}</span>
                    <Btn kind='ghost' onClick={() => nav.external(dev.verifyUrl)}>Open github.com/login/device</Btn></div>
                    : <div><Btn disabled={!cid.trim()} onClick={connect}>Connect GitHub</Btn></div>}
            </div>}
        </Section>

        <Section title='Course content'>
            <div className='acad-inline'>
                <span>Installed content: <b>{s.cat.version}</b></span>
                <Btn kind='secondary' onClick={async () => setCu(await s.svc.checkContent())}>Check for new lessons</Btn>
                {cu?.available && <Btn onClick={async () => { const r = await s.svc.installContent(); setCu(r); if (!r.error) { await s.load(); } }}>Install {cu.version}</Btn>}
            </div>
            {cu && !cu.available && !cu.error && <div className='acad-muted'>Up to date.</div>}
            {cu?.error && <div className='acad-note warn'>{cu.error}</div>}
        </Section>

        <Section title='Your data'>
            <div className='acad-inline'>
                <span className='acad-muted'>Progress lives in ~/.murayon-academy; your code in Documents/MURAYON Academy.</span>
                <Btn kind='secondary' onClick={async () => setNote(`Backup written to ${await s.svc.exportBackup()}`)}>Export backup</Btn>
                <Btn kind='ghost' onClick={async () => s.svc.openFolder(await s.svc.root())}>Open code folder</Btn>
            </div>
        </Section>
    </div>;
};

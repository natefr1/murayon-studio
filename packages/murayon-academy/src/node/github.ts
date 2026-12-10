import * as fs from 'node:fs';
import * as path from 'node:path';
import { GhDevice, GhStatus, PublishRes } from '../common/run-protocol.js';
import { run } from './proc.js';

export interface Secrets {
    get(k: string): Promise<string | undefined>;
    set(k: string, v: string): Promise<void>;
    del(k: string): Promise<void>;
}

const IGNORE = ['# MURAYON Academy defaults', '.env', '.env.*', '*.pem', '*.key', 'id_rsa*', 'node_modules/', 'target/', 'out/', 'build/',
    'dist/', '__pycache__/', '*.pyc', '.venv/', 'prog', 'prog.exe', '*.class', '.academy-backup/', '.DS_Store', ''].join('\n');

/** Content patterns that must never be pushed. */
const SECRET_RX = [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\bghp_[A-Za-z0-9]{30,}/, /\bgithub_pat_[A-Za-z0-9_]{40,}/, /\bgsk_[A-Za-z0-9]{40,}/, /\bsk-[A-Za-z0-9]{32,}/, /\bAKIA[0-9A-Z]{16}\b/];

export function findSecrets(dir: string): string[] {
    const hits: string[] = [];
    const walk = (d: string, rel = '') => {
        for (const e of fs.readdirSync(d, { withFileTypes: true })) {
            if (['.git', 'node_modules', 'target', 'out', '.academy-backup', '.venv'].includes(e.name)) { continue; }
            const p = path.join(d, e.name), r = rel + e.name;
            if (e.isDirectory()) { walk(p, r + '/'); continue; }
            if (/^\.env(\..*)?$/.test(e.name)) { hits.push(r); continue; }
            if (fs.statSync(p).size > 2_000_000) { continue; }
            const s = fs.readFileSync(p, 'utf8');
            if (SECRET_RX.some(x => x.test(s))) { hits.push(r); }
        }
    };
    walk(dir);
    return hits;
}

/** GitHub sign-in (device flow, no password in the app), repo creation, push and releases. */
export class GitHub {
    constructor(private secrets: Secrets, private git: () => Promise<string | undefined>,
        private api = 'https://api.github.com', private web = 'https://github.com') { }

    private async token(): Promise<string | undefined> { return this.secrets.get('github.token'); }

    private async call<T>(method: string, url: string, body?: unknown): Promise<{ status: number; data: T }> {
        const t = await this.token();
        const r = await fetch(this.api + url, {
            method, body: body ? JSON.stringify(body) : undefined,
            headers: { Authorization: `Bearer ${t}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'MURAYON-Academy' }
        });
        const text = await r.text();
        return { status: r.status, data: (text ? JSON.parse(text) : {}) as T };
    }

    async status(): Promise<GhStatus> {
        const clientId = await this.secrets.get('github.clientId');
        if (!(await this.token())) { return { connected: false, clientId }; }
        try {
            const u = await this.call<{ login: string; name?: string }>('GET', '/user');
            if (u.status === 401) { return { connected: false, clientId }; }
            return { connected: u.status === 200, login: u.data.login, name: u.data.name, clientId };
        } catch {
            const login = await this.secrets.get('github.login');
            return { connected: !!login, login, clientId };
        }
    }

    async start(clientId: string): Promise<GhDevice> {
        await this.secrets.set('github.clientId', clientId);
        const r = await fetch(`${this.web}/login/device/code`, {
            method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify({ client_id: clientId, scope: 'repo' })
        });
        const d = await r.json() as { device_code: string; user_code: string; verification_uri: string; interval: number; expires_in: number; error_description?: string };
        if (!r.ok || !d.device_code) { throw new Error(d.error_description ?? `GitHub refused the sign-in (HTTP ${r.status}). Check the OAuth app's Client ID and that Device Flow is enabled.`); }
        return { deviceCode: d.device_code, userCode: d.user_code, verifyUrl: d.verification_uri, interval: d.interval, expiresIn: d.expires_in };
    }

    async poll(deviceCode: string): Promise<GhStatus & { pending?: boolean; error?: string }> {
        const clientId = await this.secrets.get('github.clientId');
        const r = await fetch(`${this.web}/login/oauth/access_token`, {
            method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify({ client_id: clientId, device_code: deviceCode, grant_type: 'urn:ietf:params:oauth:grant-type:device_code' })
        });
        const d = await r.json() as { access_token?: string; error?: string; error_description?: string };
        if (d.error === 'authorization_pending' || d.error === 'slow_down') { return { connected: false, pending: true }; }
        if (!d.access_token) { return { connected: false, error: d.error_description ?? d.error ?? 'Sign-in failed' }; }
        await this.secrets.set('github.token', d.access_token);
        const s = await this.status();
        if (s.login) { await this.secrets.set('github.login', s.login); }
        return s;
    }

    async logout(): Promise<void> {
        await this.secrets.del('github.token');
        await this.secrets.del('github.login');
    }

    private async g(dir: string, args: string[], tok?: string) {
        const bin = await this.git();
        if (!bin) { throw new Error('Git is not installed. Open Toolchains to install it.'); }
        const auth = tok ? ['-c', `http.extraheader=AUTHORIZATION: basic ${Buffer.from(`x-access-token:${tok}`).toString('base64')}`] : [];
        const r = await run(bin, [...auth, ...args], { cwd: dir, timeoutMs: 120_000, env: { GIT_TERMINAL_PROMPT: '0' } });
        if (r.exit !== 0) {
            // Never echo the token back.
            const msg = (r.stderr || r.stdout).replace(/basic [A-Za-z0-9+/=]+/g, 'basic ***').trim();
            throw new Error(`git ${args[0]} failed: ${msg.split('\n').slice(-3).join(' ')}`);
        }
        return r.stdout.trim();
    }

    /**
     * Checks everything that can fail remotely before touching the folder, so an offline or
     * signed-out publish leaves the project exactly as it was.
     */
    async publish(dir: string, repo: string, message: string, isPrivate: boolean): Promise<PublishRes> {
        try {
            const tok = await this.token();
            if (!tok) { return { ok: false, error: 'Connect GitHub first (Settings → GitHub).' }; }
            if (!/^[A-Za-z0-9._-]{1,100}$/.test(repo)) { return { ok: false, error: 'Repository names may use letters, digits, . _ and - only.' }; }
            const leaks = findSecrets(dir);
            if (leaks.length) { return { ok: false, error: `Not published: possible secrets in ${leaks.join(', ')}. Remove them or add them to .gitignore.` }; }
            const me = await this.call<{ login: string; id: number; name?: string }>('GET', '/user');
            if (me.status !== 200) { return { ok: false, error: me.status === 401 ? 'GitHub sign-in expired. Reconnect GitHub.' : `GitHub error ${me.status}` }; }
            const login = me.data.login;
            const ex = await this.call('GET', `/repos/${login}/${repo}`);
            if (ex.status === 404) {
                const c = await this.call<{ message?: string }>('POST', '/user/repos', { name: repo, private: isPrivate, auto_init: false });
                if (c.status !== 201) { return { ok: false, error: `Could not create repo: ${c.data.message ?? c.status}` }; }
            } else if (ex.status !== 200) { return { ok: false, error: `GitHub error ${ex.status}` }; }

            if (!fs.existsSync(path.join(dir, '.git'))) { await this.g(dir, ['init', '-b', 'main']); }
            if (!fs.existsSync(path.join(dir, '.gitignore'))) { fs.writeFileSync(path.join(dir, '.gitignore'), IGNORE); }
            await this.g(dir, ['config', 'user.name', me.data.name || login]);
            await this.g(dir, ['config', 'user.email', `${me.data.id}+${login}@users.noreply.github.com`]);
            await this.g(dir, ['add', '-A']);
            const st = await this.g(dir, ['status', '--porcelain']);
            if (st) { await this.g(dir, ['commit', '-m', message]); }
            const url = `${this.web}/${login}/${repo}`;
            try { await this.g(dir, ['remote', 'add', 'origin', `${url}.git`]); } catch { await this.g(dir, ['remote', 'set-url', 'origin', `${url}.git`]); }
            await this.g(dir, ['push', '-u', 'origin', 'HEAD:main'], tok);
            return { ok: true, url };
        } catch (e) {
            return { ok: false, error: (e as Error).message };
        }
    }

    async release(dir: string, repo: string, tag: string, notes: string): Promise<PublishRes> {
        try {
            const tok = await this.token();
            if (!tok) { return { ok: false, error: 'Connect GitHub first.' }; }
            const me = await this.call<{ login: string }>('GET', '/user');
            await this.g(dir, ['tag', '-a', tag, '-m', tag]);
            await this.g(dir, ['push', 'origin', tag], tok);
            const r = await this.call<{ html_url?: string; message?: string }>('POST', `/repos/${me.data.login}/${repo}/releases`, { tag_name: tag, name: tag, body: notes });
            return r.status === 201 ? { ok: true, url: r.data.html_url } : { ok: false, error: r.data.message ?? `HTTP ${r.status}` };
        } catch (e) {
            return { ok: false, error: (e as Error).message };
        }
    }
}

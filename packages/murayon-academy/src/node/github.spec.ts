import { expect } from 'chai';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { GitHub, Secrets } from './github.js';

const mem = (init: Record<string, string>): Secrets => {
    const m = new Map(Object.entries(init));
    return { get: async k => m.get(k), set: async (k, v) => { m.set(k, v); }, del: async k => { m.delete(k); } };
};

describe('github publish', function () {
    this.timeout(20000);
    const project = () => {
        const d = fs.mkdtempSync(path.join(os.tmpdir(), 'acad-prj-'));
        fs.writeFileSync(path.join(d, 'main.py'), 'print(1)\n');
        return d;
    };
    const snapshot = (d: string) => fs.readdirSync(d).sort();

    it('fails cleanly offline and leaves the folder untouched', async () => {
        const d = project(), before = snapshot(d);
        const gh = new GitHub(mem({ 'github.token': 'fake' }), async () => 'git', 'http://127.0.0.1:9', 'http://127.0.0.1:9');
        const r = await gh.publish(d, 'demo', 'first', true);
        expect(r.ok).to.equal(false);
        expect(r.error).to.be.a('string');
        expect(snapshot(d)).to.deep.equal(before);
    });
    it('asks to connect when signed out', async () => {
        const r = await new GitHub(mem({}), async () => 'git').publish(project(), 'demo', 'm', true);
        expect(r).to.deep.equal({ ok: false, error: 'Connect GitHub first (Settings → GitHub).' });
    });
    it('refuses to publish a private key', async () => {
        const d = project();
        fs.writeFileSync(path.join(d, 'k.txt'), '-----BEGIN RSA PRIVATE KEY-----\nabc\n');
        const r = await new GitHub(mem({ 'github.token': 'x' }), async () => 'git', 'http://127.0.0.1:9').publish(d, 'demo', 'm', true);
        expect(r.error).to.match(/possible secrets in k\.txt/);
    });
});

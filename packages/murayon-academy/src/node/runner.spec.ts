import { expect } from 'chai';
import * as os from 'node:os';
import { Ex } from '../common/content.js';
import { Runner } from './runner.js';
import { Toolchains } from './toolchains.js';

const py = (code: string, test: Ex['test'], timeoutMs?: number): Ex => ({ id: 'e', kind: 'guided', title: 't', prompt: '', lang: 'python', main: 'ex.py',
    files: { 'ex.py': code }, solution: { 'ex.py': code }, test, hints: [], timeoutMs });
const io = { kind: 'io' as const, cases: [{ name: 'c', stdin: '', stdout: 'x' }] };

describe('runner', function () {
    this.timeout(30000);
    const tools = new Toolchains();
    const r = new Runner(tools);

    it('kills an infinite loop at the time limit', async () => {
        const t0 = Date.now();
        const out = await r.run(py('while True:\n    pass\n', io, 1500), os.tmpdir(), true);
        expect(out.timedOut).to.equal(true);
        expect(out.tests[0].msg).to.equal('Timed out after 1.5 s');
        expect(Date.now() - t0).to.be.lessThan(4000);
    });
    it('caps huge output at 64 KB', async () => {
        const out = await r.run(py("import sys\nfor i in range(200000): sys.stdout.write('x'*20 + '\\n')\n", io), os.tmpdir(), true);
        expect(out.truncated).to.equal(true);
        expect(out.stdout.length).to.be.lessThan(64 * 1024 + 100);
    });
    it('reports a missing toolchain instead of crashing', async () => {
        const t2 = new Toolchains(); t2.svl = '/nonexistent/svl';
        const ex: Ex = { ...py('', { kind: 'harness', file: 'test.svl', code: '' }), lang: 'svl', main: 'ex.svl', files: { 'ex.svl': '' }, solution: { 'ex.svl': '' } };
        const out = await new Runner(t2).run(ex, os.tmpdir(), true);
        expect(out.phase).to.equal('tools');
        expect(out.missing).to.deep.equal(['svl']);
    });
    it('passes a harness test', async () => {
        const out = await r.run(py('def add(a, b):\n    return a + b\n', { kind: 'harness', file: 'test.py', code: "from ex import add\nprint('@@PASS add' if add(2,3)==5 else '@@FAIL add :: wrong')\n" }), os.tmpdir(), true);
        expect(out.ok).to.equal(true);
    });
});

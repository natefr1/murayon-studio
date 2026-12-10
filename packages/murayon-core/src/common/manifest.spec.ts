import { expect } from 'chai';
import { checkName, newManifest, parse, serialize, TEMPLATES, validate } from './manifest.js';

const tpl = TEMPLATES.find(t => t.id === 'invention')!;
const ws = new Set(['code', 'cad', 'physics', 'electronics', 'math', 'research', 'compute']);

describe('project manifest', () => {
    it('round-trips a fresh manifest with no issues', () => {
        const m = newManifest('Generator-MK1', tpl, 'abc', new Date('2026-12-10T00:00:00Z'));
        const r = parse(serialize(m), ws);
        expect(r.issues).to.deep.equal([]);
        expect(r.manifest!.name).to.equal('Generator-MK1');
        expect(r.manifest!.units.length).to.equal('m');
        expect(r.manifest!.history).to.have.length(1);
    });

    it('reports invalid JSON without throwing', () => {
        const r = parse('{ nope');
        expect(r.manifest).to.equal(undefined);
        expect(r.issues[0].msg).to.match(/Invalid JSON/);
    });

    it('collects every error, not just the first', () => {
        const issues = validate({ schemaVersion: 1, type: 'banana', workspaces: 'code', units: {} });
        const paths = issues.map(i => i.path);
        expect(paths).to.include.members(['id', 'name', 'type', 'created', 'workspaces', 'units.length', 'units.system']);
    });

    it('rejects manifests from a newer Studio', () => {
        const m = { ...newManifest('x', tpl, 'id'), schemaVersion: 2 };
        expect(validate(m)[0].msg).to.match(/newer/);
    });

    it('warns (not errors) on unknown workspaces so extension projects still open', () => {
        const m = { ...newManifest('x', tpl, 'id'), workspaces: ['code', 'quantum'] };
        const r = parse(JSON.stringify(m), ws);
        expect(r.manifest).to.not.equal(undefined);
        expect(r.issues).to.have.length(1);
        expect(r.issues[0].severity).to.equal('warning');
    });

    it('warns on model paths escaping the project', () => {
        const m = { ...newManifest('x', tpl, 'id'), models: [{ id: 'a', path: '../outside.step' }, { id: 'b', path: 'C:/abs.step' }] };
        expect(validate(m).filter(i => i.severity === 'warning')).to.have.length(2);
    });
});

describe('checkName', () => {
    it('accepts normal names', () => {
        expect(checkName('Generator-MK1')).to.equal(undefined);
    });
    it('rejects bad names', () => {
        for (const n of ['', '   ', 'a/b', 'what?', 'CON', 'trail.', 'x'.repeat(81)]) {
            expect(checkName(n), n).to.be.a('string');
        }
    });
});

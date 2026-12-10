import { expect } from 'chai';
import { BUILTIN_WS, WsRegistry } from './workspaces.js';
import { cpuPercent, parseNvidiaSmi } from './compute-protocol.js';

describe('workspace registry', () => {
    it('registers built-ins sorted by order', () => {
        const r = new WsRegistry(BUILTIN_WS);
        expect(r.all().map(w => w.id)).to.deep.equal(
            ['code', 'cad', 'physics', 'electronics', 'math', 'robotics', 'research', 'compute', 'lab']);
    });

    it('rejects duplicates and bad ids', () => {
        const r = new WsRegistry(BUILTIN_WS);
        expect(() => r.add({ ...BUILTIN_WS[0] })).to.throw(/already/);
        expect(() => r.add({ ...BUILTIN_WS[0], id: 'Bad Id' })).to.throw(/Invalid/);
    });

    it('never marks a planned workspace as having available capabilities', () => {
        for (const w of BUILTIN_WS.filter(x => x.status === 'planned')) {
            expect(w.caps.every(c => c.status === 'planned'), w.id).to.equal(true);
        }
    });
});

describe('compute helpers', () => {
    it('computes cpu percent from cumulative samples', () => {
        expect(cpuPercent({ idle: 100, total: 200 }, { idle: 150, total: 400 })).to.equal(75);
        expect(cpuPercent({ idle: 1, total: 1 }, { idle: 1, total: 1 })).to.equal(0);
    });

    it('parses nvidia-smi csv output', () => {
        const g = parseNvidiaSmi('NVIDIA GeForce RTX 4070 Laptop GPU, 12, 1024, 8188, 51\n');
        expect(g).to.deep.equal([{ name: 'NVIDIA GeForce RTX 4070 Laptop GPU', util: 12, memUsed: 1024, memTotal: 8188, temp: 51 }]);
    });

    it('tolerates [N/A] fields', () => {
        expect(parseNvidiaSmi('GPU, [N/A], 10, 20, [N/A]')[0]).to.deep.include({ util: 0, temp: undefined });
    });
});

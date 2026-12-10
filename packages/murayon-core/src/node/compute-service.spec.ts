import { expect } from 'chai';
import 'reflect-metadata';
import { ComputeServiceImpl } from './compute-service.js';

describe('ComputeServiceImpl (integration, real host)', function () {
    this.timeout(10000);

    it('returns real, internally consistent host metrics', async () => {
        const svc = new ComputeServiceImpl();
        await new Promise(r => setTimeout(r, 300));
        const s = await svc.snapshot();
        expect(s.cores).to.be.greaterThan(0);
        expect(s.memTotal).to.be.greaterThan(s.memUsed).and.greaterThan(0);
        expect(s.cpu).to.be.within(0, 100);
        // Either GPUs were reported, or there is an explicit reason why not — never silent zeros.
        expect(s.gpus !== undefined || typeof s.gpuNote === 'string').to.equal(true);
    });
});

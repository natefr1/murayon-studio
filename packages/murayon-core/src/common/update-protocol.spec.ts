import { expect } from 'chai';
import { updateLabel } from './update-protocol.js';

describe('update labels', () => {
    it('shows actionable states only', () => {
        expect(updateLabel({ phase: 'none', current: '0.1.0' })).to.equal(undefined);
        expect(updateLabel({ phase: 'disabled', current: '0.1.0' })).to.equal(undefined);
        expect(updateLabel({ phase: 'available', current: '0.1.0', version: '0.2.0' })).to.equal('Update 0.2.0 available');
        expect(updateLabel({ phase: 'downloading', current: '0.1.0', version: '0.2.0', percent: 41.6 })).to.equal('Downloading 0.2.0 42%');
        expect(updateLabel({ phase: 'ready', current: '0.1.0', version: '0.2.0' })).to.equal('Restart to update to 0.2.0');
    });
});

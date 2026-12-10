import { expect } from 'chai';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { progressFile } from './store.js';
import { newer } from './content-service.js';

describe('progress store', () => {
    it('keeps attempts for lessons that no longer exist across reloads', async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acad-'));
        const a = progressFile(dir);
        await a.update(s => s.attempts.push({ lesson: 'removed-lesson', ex: 'removed-e1', ev: 'exercise', at: 1, passed: true, hint: 0 }));
        const b = progressFile(dir);
        expect(b.get().attempts).to.have.length(1);
        expect(b.get().attempts[0].lesson).to.equal('removed-lesson');
    });
    it('keeps a copy of an unreadable progress file', () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acad-'));
        fs.writeFileSync(path.join(dir, 'progress.json'), '{broken');
        progressFile(dir).get();
        expect(fs.readdirSync(dir).some(f => f.startsWith('progress.json.corrupt-'))).to.equal(true);
    });
    it('compares bundle versions', () => {
        expect(newer('2026.12.10-2', '2026.12.10-1')).to.equal(true);
        expect(newer('2026.12.9-5', '2026.12.10-1')).to.equal(false);
    });
});

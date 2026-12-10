import { expect } from 'chai';
import { logHeading, notePathFor, relPath } from './notes.js';
import { findTodos } from './scan-protocol.js';

describe('notes', () => {
    it('maps source files to notes/files/<path>.md', () => {
        expect(relPath('/p', '/p/src/wire.py')).to.equal('src/wire.py');
        expect(relPath('C:\\Users\\N\\proj', 'c:\\users\\n\\proj\\src\\a.rs')).to.equal('src/a.rs');
        expect(relPath('/p', '/other/x.py')).to.equal(undefined);
        expect(notePathFor('src/wire.py')).to.equal('notes/files/src/wire.py.md');
        expect(notePathFor('notes/log.md')).to.equal(undefined);
    });

    it('formats log headings in local time', () => {
        expect(logHeading(new Date(2026, 11, 10, 15, 46))).to.equal('## 2026-12-10 15:46');
    });
});

describe('todo scan', () => {
    it('finds markers and trims comment closers', () => {
        const t = findTodos('a\n// TODO: wire up flux\n/* FIXME broken */\nx = 1 # HACK(temp) fix later\n<!-- BUG: z -->', '/p/a', 'a');
        expect(t.map(x => [x.line, x.tag, x.text])).to.deep.equal([
            [1, 'TODO', 'wire up flux'], [2, 'FIXME', 'broken'], [3, 'HACK', 'temp) fix later'], [4, 'BUG', 'z']
        ]);
    });
});

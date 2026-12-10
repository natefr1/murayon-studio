import { expect } from 'chai';
import { planRun, q, RunContext } from './run.js';

const lin = (o: Partial<RunContext>): RunContext => ({ rootFiles: [], shell: 'bash', ...o });
const win = (o: Partial<RunContext>): RunContext => ({ rootFiles: [], shell: 'pwsh', ...o });

describe('one-click run', () => {
    it('runs a python file with python3 on bash and python on PowerShell', () => {
        expect(planRun(lin({ file: '/p/src/wire.py' }))!.command).to.equal('cd /p/src && python3 /p/src/wire.py');
        expect(planRun(win({ file: 'C:\\p\\wire.py' }))!.command)
            .to.equal("Set-Location -LiteralPath 'C:\\p'; if ($?) { & 'python' 'C:\\p\\wire.py' }");
    });

    it('prefers the project virtualenv', () => {
        expect(planRun(lin({ file: '/p/a.py', venvPython: '/p/.venv/bin/python' }))!.command).to.contain('/p/.venv/bin/python /p/a.py');
    });

    it('compiles and runs C++, only running on success', () => {
        expect(planRun(lin({ file: '/p/m.cpp' }))!.command).to.equal('cd /p && g++ -std=c++20 /p/m.cpp -o /p/m && /p/m');
        expect(planRun(win({ file: 'C:\\p\\m.cpp' }))!.command).to.contain("if ($?) { & 'C:\\p\\m.exe' }");
    });

    it('uses cargo for Rust files inside a Cargo project', () => {
        const p = planRun(lin({ file: '/p/src/main.rs', root: '/p', rootFiles: ['Cargo.toml'] }))!;
        expect(p.label).to.equal('cargo run');
        expect(p.cwd).to.equal('/p');
    });

    it('falls back to the project target with no runnable file open', () => {
        expect(planRun(lin({ file: '/p/README.md', root: '/p', rootFiles: ['package.json'], npmScripts: { dev: 'vite' } }))!.label).to.equal('npm run dev');
        expect(planRun(lin({ root: '/p', rootFiles: ['go.mod'] }))!.label).to.equal('go run .');
    });

    it('honours user overrides (e.g. a custom language)', () => {
        const p = planRun(lin({ file: '/p/x.svl', custom: { '.svl': 'svl run ${file}' } }))!;
        expect(p.kind).to.equal('custom');
        expect(p.command).to.equal('cd /p && svl run /p/x.svl');
    });

    it('returns undefined when nothing can run', () => {
        expect(planRun(lin({ file: '/p/notes.md' }))).to.equal(undefined);
    });

    it('quotes paths with spaces and quotes', () => {
        expect(q("/a b/it's.py", 'bash')).to.equal(`'/a b/it'\\''s.py'`);
        expect(q("C:\\a b\\it's.py", 'pwsh')).to.equal("'C:\\a b\\it''s.py'");
    });
});

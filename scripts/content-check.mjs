#!/usr/bin/env node
// Validates every course package in academy-content/ and runs every exercise:
//   - the reference solution must pass all hidden tests
//   - the starter code must NOT pass (otherwise the exercise teaches nothing)
// Exercises whose toolchain is missing are reported as skipped (use --strict to fail instead).
// Usage: npm run content:check [-- --strict] [-- --course python]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readFolder } from '../packages/murayon-academy/lib/node/content-service.js';
import { validateCourse } from '../packages/murayon-academy/lib/common/validate.js';
import { Runner } from '../packages/murayon-academy/lib/node/runner.js';
import { Toolchains } from '../packages/murayon-academy/lib/node/toolchains.js';

const args = process.argv.slice(2);
const strict = args.includes('--strict');
const only = args.includes('--course') ? args[args.indexOf('--course') + 1] : undefined;
const root = path.resolve(import.meta.dirname, '..', 'academy-content');
const b = readFolder(root);
const tools = new Toolchains();
if (process.env.SVL_PATH) { tools.svl = process.env.SVL_PATH; }
const runner = new Runner(tools);

let fail = 0, ok = 0, skip = 0;
const bad = (where, msg) => { fail++; console.log(`  ✗ ${where}: ${msg}`); };

for (const c of b.courses.filter(c => !only || c.id === only)) {
    const lessons = b.lessons.filter(l => l.course === c.id);
    console.log(`\n${c.short}  (${lessons.length} lessons)`);
    for (const i of validateCourse(c, lessons)) { bad(i.where, i.msg); }
    for (const l of lessons.filter(l => !l.draft)) {
        for (const ex of l.exercises) {
            const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'acad-starter-'));
            for (const [n, code] of Object.entries(ex.files)) { fs.mkdirSync(path.dirname(path.join(tmp, n)), { recursive: true }); fs.writeFileSync(path.join(tmp, n), code); }
            const ref = await runner.run(ex, tmp, true);
            if (ref.phase === 'tools') { skip++; if (strict) { bad(ex.id, `toolchain missing: ${ref.missing.join(', ')}`); } continue; }
            if (!ref.ok) {
                bad(ex.id, `reference solution fails: ${ref.phase} ${ref.tests.filter(t => !t.ok).map(t => `${t.name}${t.msg ? ` (${t.msg})` : ''}`).join('; ')} ${ref.stderr.slice(0, 400)}`);
                continue;
            }
            const st = await runner.run(ex, tmp, false);
            if (st.ok) { bad(ex.id, 'starter code already passes the tests'); continue; }
            ok++;
            fs.rmSync(tmp, { recursive: true, force: true });
        }
    }
}
const ids = new Set(b.courses.map(c => c.id));
for (const p of b.projects) {
    if (!p.milestones?.length || !p.acceptance?.length) { bad(p.id, 'project needs milestones and acceptance criteria'); }
    for (const r of p.requires ?? []) { if (!ids.has(r)) { bad(p.id, `requires unknown course '${r}'`); } }
}
console.log(`\n${ok} exercises verified, ${skip} skipped (toolchain missing), ${fail} problems. Content ${b.version}.`);
process.exit(fail ? 1 : 0);

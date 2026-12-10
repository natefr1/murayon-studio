import * as fs from 'node:fs';
import * as path from 'node:path';
import { Project } from '../common/content.js';
import { Check } from '../common/run-protocol.js';
import { findSecrets } from './github.js';
import { run } from './proc.js';

const TODO = '<!-- TODO -->';
const WIN = process.platform === 'win32';

interface Kit { test: string[]; files: Record<string, string>; ci: string; }

const ciJob = (setup: string, test: string) => `name: CI
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
${setup}      - run: ${test}
`;

/** Language starter kits: test command, minimal files, CI workflow. */
function kit(lang: string, slug: string): Kit {
    const mod = slug.replace(/-/g, '_');
    switch (lang) {
        case 'python': return {
            test: ['python', '-m', 'pytest', '-q'],
            files: {
                'pyproject.toml': `[project]\nname = "${slug}"\nversion = "0.1.0"\nrequires-python = ">=3.11"\n\n[tool.pytest.ini_options]\npythonpath = ["src"]\n`,
                [`src/${mod}/__init__.py`]: '', 'tests/test_smoke.py': `import ${mod}\n\n\ndef test_imports():\n    assert ${mod} is not None\n`
            },
            ci: ciJob('      - uses: actions/setup-python@v6\n        with: { python-version: "3.12" }\n      - run: pip install pytest\n', 'pytest -q')
        };
        case 'rust': return {
            test: ['cargo', 'test', '--quiet'],
            files: { 'Cargo.toml': `[package]\nname = "${mod}"\nversion = "0.1.0"\nedition = "2021"\n`, 'src/lib.rs': '#[cfg(test)]\nmod tests {\n    #[test]\n    fn smoke() {}\n}\n', 'tests/.gitkeep': '' },
            ci: ciJob('', 'cargo test --all')
        };
        case 'javascript': case 'typescript': return {
            test: [WIN ? 'npm.cmd' : 'npm', 'test', '--silent'],
            files: {
                'package.json': JSON.stringify({ name: slug, version: '0.1.0', type: 'module', private: true, scripts: { test: 'node --test tests/' } }, null, 2) + '\n',
                'src/index.js': 'export {};\n', 'tests/smoke.test.js': "import { test } from 'node:test';\nimport assert from 'node:assert';\n\ntest('smoke', () => assert.ok(true));\n"
            },
            ci: ciJob('      - uses: actions/setup-node@v5\n        with: { node-version: 22 }\n', 'npm test')
        };
        case 'cpp': case 'c': return {
            test: ['cmake', '--build', 'build', '--target', 'check'],
            files: {
                'CMakeLists.txt': `cmake_minimum_required(VERSION 3.20)\nproject(${mod} ${lang === 'c' ? 'C' : 'CXX'})\n${lang === 'c' ? 'set(CMAKE_C_STANDARD 17)' : 'set(CMAKE_CXX_STANDARD 20)'}\nenable_testing()\nadd_executable(tests tests/main.${lang})\nadd_test(NAME tests COMMAND tests)\nadd_custom_target(check COMMAND \${CMAKE_CTEST_COMMAND} --output-on-failure DEPENDS tests)\n`,
                [`tests/main.${lang}`]: lang === 'c' ? '#include <assert.h>\nint main(void) { assert(1); return 0; }\n' : '#include <cassert>\nint main() { assert(true); }\n', 'src/.gitkeep': ''
            },
            ci: ciJob('', 'cmake -S . -B build && cmake --build build --target check')
        };
        case 'java': return {
            test: [WIN ? 'mvn.cmd' : 'mvn', '-q', 'test'],
            files: { 'src/main/java/.gitkeep': '', 'src/test/java/.gitkeep': '', 'tests/.gitkeep': '' },
            ci: ciJob('      - uses: actions/setup-java@v5\n        with: { distribution: temurin, java-version: 21 }\n', 'mvn -q test')
        };
        case 'swift': return {
            test: ['swift', 'test'],
            files: { 'Package.swift': `// swift-tools-version:5.9\nimport PackageDescription\nlet package = Package(name: "${mod}", targets: [.target(name: "${mod}"), .testTarget(name: "${mod}Tests", dependencies: ["${mod}"])])\n`, [`Sources/${mod}/${mod}.swift`]: '', [`Tests/${mod}Tests/SmokeTests.swift`]: `import XCTest\n@testable import ${mod}\nfinal class SmokeTests: XCTestCase { func testSmoke() { XCTAssertTrue(true) } }\n`, 'tests/.gitkeep': '' },
            ci: `name: CI\non: [push, pull_request]\njobs:\n  test:\n    runs-on: macos-latest\n    steps:\n      - uses: actions/checkout@v5\n      - run: swift test\n`
        };
        case 'lua': return { test: ['lua', 'tests/run.lua'], files: { 'src/init.lua': 'return {}\n', 'tests/run.lua': 'assert(true)\nprint("ok")\n' }, ci: ciJob('      - run: sudo apt-get install -y lua5.4\n', 'lua5.4 tests/run.lua') };
        case 'bash': return { test: ['bash', 'tests/run.sh'], files: { 'src/main.sh': '#!/usr/bin/env bash\nset -euo pipefail\n', 'tests/run.sh': '#!/usr/bin/env bash\nset -euo pipefail\necho ok\n' }, ci: ciJob('', 'bash tests/run.sh && shellcheck src/*.sh') };
        default: return { test: [], files: { 'src/.gitkeep': '', 'tests/.gitkeep': '' }, ci: ciJob('', 'echo "add your test command"') };
    }
}

function readme(p: Project): string {
    return `# ${p.title}\n\n${TODO} Replace this line with one paragraph: what it does and why it matters.\n\n## Objective\n\n${p.objective}\n\n` +
        `## Milestones\n\n${p.milestones.map(m => `- [ ] ${m}`).join('\n')}\n\n## Acceptance criteria\n\n${p.acceptance.map(a => `- ${a}`).join('\n')}\n\n` +
        `## Install\n\n${TODO}\n\n## Usage\n\n${TODO}\n\n## Benchmarks\n\n${TODO}\n`;
}

const ARCH = `# Architecture\n\n${TODO}\n\n## Components\n\n## Data flow\n\n## Concurrency and failure model\n\n## Trade-offs\n`;
const ADR = `# 1. Record architecture decisions\n\nDate: ${new Date().toISOString().slice(0, 10)}\n\n## Decision\n\nArchitecture decisions are recorded in docs/decisions/ as short numbered files: context, decision, consequences.\n`;

export function scaffold(root: string, p: Project, lang: string): string {
    const dir = path.join(root, 'projects', p.id.replace(/^prj-/, ''));
    const k = kit(lang, p.id.replace(/^prj-/, ''));
    const files: Record<string, string> = {
        'README.md': readme(p), 'CHANGELOG.md': '# Changelog\n\n## Unreleased\n', 'docs/architecture.md': ARCH,
        'docs/installation.md': `# Installation\n\n${TODO}\n`, 'docs/decisions/0001-record-architecture-decisions.md': ADR,
        'examples/.gitkeep': '', 'scripts/.gitkeep': '', '.github/workflows/ci.yml': k.ci,
        '.murayon/academy.json': JSON.stringify({ project: p.id, lang, test: k.test }, null, 2) + '\n',
        ...(p.tier >= 3 ? { 'benchmarks/.gitkeep': '' } : {}), ...k.files
    };
    for (const [n, c] of Object.entries(files)) {
        const f = path.join(dir, n);
        if (fs.existsSync(f)) { continue; }
        fs.mkdirSync(path.dirname(f), { recursive: true });
        fs.writeFileSync(f, c);
    }
    return dir;
}

const filled = (f: string) => fs.existsSync(f) && !fs.readFileSync(f, 'utf8').includes(TODO);
const hasTests = (d: string) => fs.existsSync(d) && fs.readdirSync(d, { recursive: true }).some(f => !String(f).endsWith('.gitkeep'));

export async function review(dir: string): Promise<Check[]> {
    const j = (...p: string[]) => path.join(dir, ...p);
    let cfg: { test?: string[] } = {};
    try { cfg = JSON.parse(fs.readFileSync(j('.murayon', 'academy.json'), 'utf8')); } catch { /* none */ }
    const checks: Check[] = [
        { name: 'README describes the project', ok: filled(j('README.md')), detail: 'Replace every <!-- TODO --> in README.md.' },
        { name: 'LICENSE chosen', ok: fs.existsSync(j('LICENSE')), detail: 'Add a LICENSE file (MIT is common for portfolio projects).' },
        { name: 'CHANGELOG kept', ok: fs.existsSync(j('CHANGELOG.md')) },
        { name: 'Architecture documented', ok: filled(j('docs', 'architecture.md')), detail: 'Fill in docs/architecture.md.' },
        { name: 'Tests exist', ok: hasTests(j('tests')) || hasTests(j('Tests')) || hasTests(j('src', 'test')) },
        { name: 'CI workflow', ok: fs.existsSync(j('.github', 'workflows', 'ci.yml')) }
    ];
    const leaks = findSecrets(dir);
    checks.push({ name: 'No secrets in files', ok: !leaks.length, detail: leaks.length ? leaks.join(', ') : undefined });
    if (cfg.test?.length) {
        if (cfg.test[0] === 'cmake' && !fs.existsSync(j('build'))) {
            await run('cmake', ['-S', '.', '-B', 'build'], { cwd: dir, timeoutMs: 120_000 });
        }
        const r = await run(cfg.test[0], cfg.test.slice(1), { cwd: dir, timeoutMs: 300_000 });
        checks.push(r.notFound
            ? { name: `Test command (${cfg.test.join(' ')})`, ok: false, detail: `${cfg.test[0]} is not installed.` }
            : { name: `Test command (${cfg.test.join(' ')})`, ok: r.exit === 0, detail: r.exit === 0 ? undefined : (r.stderr || r.stdout).split('\n').slice(-8).join('\n') });
    }
    return checks;
}

#!/usr/bin/env node
// Downloads the extra VS Code extensions MURAYON Studio bundles (language
// servers, debuggers, hex editor) from Open VSX into ./plugins, picking the
// right platform build. Runs after `theia download:plugins` (built-in pack).
//
//   node scripts/plugins.mjs                 # current OS/arch
//   MURAYON_TARGET=win32-x64 node scripts/plugins.mjs
//
// Pin a version by adding `version`. Resolved versions are written to
// murayon-plugins.lock.json (repo root, kept out of the plugins folder) so a build can be reproduced.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import extract from 'extract-zip';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'plugins');
const API = 'https://open-vsx.org/api';

/** What Studio Code ships with. `why` documents the purpose for the docs page. */
export const PLUGINS = [
    { id: 'llvm-vs-code-extensions.vscode-clangd', why: 'C / C++ language server (clangd)' },
    { id: 'vadimcn.vscode-lldb', why: 'C / C++ / Rust debugger (CodeLLDB)' },
    { id: 'rust-lang.rust-analyzer', why: 'Rust language server' },
    { id: 'detachhead.basedpyright', why: 'Python language server' },
    { id: 'ms-python.debugpy', why: 'Python debugger' },
    { id: 'golang.go', why: 'Go language support (uses gopls)' },
    { id: 'redhat.java', why: 'Java language server' },
    { id: 'vscjava.vscode-java-debug', why: 'Java debugger' },
    { id: 'mads-hartmann.bash-ide-vscode', why: 'Shell script language server' },
    { id: '13xforever.language-x86-64-assembly', why: 'x86-64 assembly syntax' },
    { id: 'ms-vscode.hexeditor', why: 'Hex editor / binary inspection' }
];

const target = process.env.MURAYON_TARGET ?? `${process.platform === 'win32' ? 'win32' : process.platform}-${os.arch()}`;

async function json(url) {
    const r = await fetch(url, { headers: { accept: 'application/json' } });
    if (!r.ok) { throw new Error(`${r.status} ${r.statusText} for ${url}`); }
    return r.json();
}

async function resolve(p) {
    const [ns, name] = p.id.split('.');
    const base = `${API}/${ns}/${name}`;
    // Platform-specific extensions: ask for this target first, fall back to universal.
    for (const t of [target, 'universal']) {
        try {
            const m = await json(p.version ? `${base}/${t}/${p.version}` : `${base}/${t}`);
            const url = m.files?.download ?? m.downloads?.[t];
            if (url) { return { version: m.version, url, platform: t }; }
        } catch { /* try next */ }
    }
    const m = await json(p.version ? `${base}/${p.version}` : base);
    const url = m.downloads?.[target] ?? m.downloads?.universal ?? m.files?.download;
    if (!url) { throw new Error(`no download for ${p.id} (${target})`); }
    return { version: m.version, url, platform: m.targetPlatform ?? 'universal' };
}

async function install(p, info) {
    const dir = path.join(OUT, p.id);
    const pkg = path.join(dir, 'extension', 'package.json');
    if (fs.existsSync(pkg) && JSON.parse(fs.readFileSync(pkg, 'utf8')).version === info.version) {
        return 'up to date';
    }
    const r = await fetch(info.url);
    if (!r.ok) { throw new Error(`${r.status} downloading ${info.url}`); }
    const tmp = path.join(os.tmpdir(), `${p.id}-${info.version}.vsix`);
    fs.writeFileSync(tmp, Buffer.from(await r.arrayBuffer()));
    fs.rmSync(dir, { recursive: true, force: true });
    await extract(tmp, { dir: dir });
    fs.rmSync(tmp, { force: true });
    return 'installed';
}

fs.mkdirSync(OUT, { recursive: true });
const lock = { target, resolved: new Date().toISOString(), plugins: {} };
let failed = 0;
for (const p of PLUGINS) {
    try {
        const info = await resolve(p);
        const state = await install(p, info);
        lock.plugins[p.id] = { version: info.version, platform: info.platform };
        console.log(`  ${state.padEnd(11)} ${p.id}@${info.version} [${info.platform}]`);
    } catch (e) {
        failed++;
        console.error(`  FAILED      ${p.id}: ${e.message}`);
    }
}
fs.writeFileSync(path.join(ROOT, 'murayon-plugins.lock.json'), JSON.stringify(lock, null, 2) + '\n');
if (failed) {
    console.error(`${failed} plugin(s) failed. Studio still runs; those languages fall back to syntax only.`);
    process.exitCode = process.env.MURAYON_PLUGINS_STRICT ? 1 : 0;
}

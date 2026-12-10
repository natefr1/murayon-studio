#!/usr/bin/env node
// Sets an app's version: node scripts/bump.mjs 0.2.0            (MURAYON Studio)
//                        node scripts/bump.mjs academy 0.2.0    (MURAYON Academy)
// The Electron app's version is what OTA updates compare against, so bump before each release.
import fs from 'node:fs';
const academy = process.argv[2] === 'academy';
const v = process.argv[academy ? 3 : 2];
if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(v ?? '')) { console.error('usage: bump.mjs [academy] <semver>'); process.exit(1); }
const files = academy
    ? ['packages/murayon-academy/package.json', 'applications/academy/package.json']
    : ['package.json', 'packages/murayon-core/package.json', 'applications/electron/package.json', 'applications/browser/package.json'];
for (const f of files) {
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    j.version = v;
    fs.writeFileSync(f, JSON.stringify(j, null, 2) + '\n');
    console.log(`${f} -> ${v}`);
}
console.log('Now run npm install to refresh package-lock.json.');

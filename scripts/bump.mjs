#!/usr/bin/env node
// Sets one version across every package: node scripts/bump.mjs 0.2.0   (or 0.2.0-beta.1)
// The Electron app's version is what OTA updates compare against, so bump before each release.
import fs from 'node:fs';
const v = process.argv[2];
if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/.test(v ?? '')) { console.error('usage: bump.mjs <semver>'); process.exit(1); }
const files = ['package.json', 'packages/murayon-core/package.json', 'applications/electron/package.json', 'applications/browser/package.json'];
for (const f of files) {
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    j.version = v;
    for (const d of ['dependencies', 'devDependencies']) { if (j[d]?.['@murayon/core']) { j[d]['@murayon/core'] = v; } }
    fs.writeFileSync(f, JSON.stringify(j, null, 2) + '\n');
    console.log(`${f} -> ${v}`);
}
console.log('Now run npm install to refresh package-lock.json.');

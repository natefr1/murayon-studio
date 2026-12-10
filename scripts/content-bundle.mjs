#!/usr/bin/env node
// Packs academy-content/ into one gzipped JSON bundle plus the content.json manifest the
// app polls. Output: dist/content/. Published to the 'content' prerelease of
// natefr1/murayon-academy-releases by .github/workflows/academy-content.yml.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { readFolder } from '../packages/murayon-academy/lib/node/content-service.js';

const root = path.resolve(import.meta.dirname, '..');
const b = readFolder(path.join(root, 'academy-content'));
const notes = fs.existsSync(path.join(root, 'academy-content', 'NOTES.md')) ? fs.readFileSync(path.join(root, 'academy-content', 'NOTES.md'), 'utf8').trim() : '';
const gz = zlib.gzipSync(Buffer.from(JSON.stringify(b)), { level: 9 });
const out = path.join(root, 'dist', 'content');
fs.mkdirSync(out, { recursive: true });
const file = `bundle-${b.version}.json.gz`;
fs.writeFileSync(path.join(out, file), gz);
const manifest = {
    version: b.version, notes,
    url: `https://github.com/natefr1/murayon-academy-releases/releases/download/content/${file}`,
    sha256: crypto.createHash('sha256').update(gz).digest('hex')
};
fs.writeFileSync(path.join(out, 'content.json'), JSON.stringify(manifest, null, 2));
console.log(`${file}: ${b.courses.length} courses, ${b.lessons.length} lessons, ${b.projects.length} projects, ${(gz.length / 1024).toFixed(0)} KB`);

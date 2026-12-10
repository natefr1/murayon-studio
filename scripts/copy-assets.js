// Copies non-TypeScript assets (CSS, SVG, JSON) from src to lib, keeping the folder layout.
const fs = require('fs');
const path = require('path');

const [src, out] = process.argv.slice(2);
const exts = new Set(['.css', '.svg', '.json', '.png']);

function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, ent.name);
        if (ent.isDirectory()) { walk(p); continue; }
        if (!exts.has(path.extname(ent.name))) { continue; }
        const dest = path.join(out, path.relative(src, p));
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.copyFileSync(p, dest);
    }
}

walk(src);

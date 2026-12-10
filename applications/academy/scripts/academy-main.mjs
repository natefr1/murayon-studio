// Electron entry point for MURAYON Academy.
// Points Theia at the bundled plugins (language servers, debuggers, git) and at the
// bundled course content, then hands over to the generated Theia main.
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const first = (...ps) => ps.find(p => fs.existsSync(p));
// Installed app: resources/app/<x>. Dev checkout: <repo>/<x>.
const plugins = first(path.resolve(here, '..', 'plugins'), path.resolve(here, '..', '..', '..', 'plugins'));
if (plugins && !process.env.THEIA_DEFAULT_PLUGINS) { process.env.THEIA_DEFAULT_PLUGINS = `local-dir:${plugins}`; }
const content = first(path.resolve(here, '..', 'academy-content'), path.resolve(here, '..', '..', '..', 'academy-content'));
if (content && !process.env.MURAYON_ACADEMY_CONTENT) { process.env.MURAYON_ACADEMY_CONTENT = content; }
const userExt = path.join(os.homedir(), '.murayon-academy', 'extensions');
process.env.THEIA_PLUGINS = [process.env.THEIA_PLUGINS, `local-dir:${userExt}`].filter(Boolean).join(',');

await import('../lib/backend/electron-main.js');

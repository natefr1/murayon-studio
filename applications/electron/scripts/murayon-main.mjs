// Electron entry point for MURAYON Studio.
// Points Theia at the bundled plugins (language servers, git, hex editor), then
// hands over to the generated Theia main.
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
// Installed app: resources/app/plugins. Dev checkout: <repo>/plugins.
const bundled = [path.resolve(here, '..', 'plugins'), path.resolve(here, '..', '..', '..', 'plugins')].find(p => fs.existsSync(p));
if (bundled && !process.env.THEIA_DEFAULT_PLUGINS) {
    process.env.THEIA_DEFAULT_PLUGINS = `local-dir:${bundled}`;
}
// Extensions the user installs later live in their profile, never in the install dir.
const userExt = path.join(os.homedir(), '.murayon-studio', 'extensions');
process.env.THEIA_PLUGINS = [process.env.THEIA_PLUGINS, `local-dir:${userExt}`].filter(Boolean).join(',');

await import('../lib/backend/electron-main.js');

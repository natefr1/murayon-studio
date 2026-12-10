# Development setup, build, test, packaging

## Prerequisites

| | Windows | Linux |
|---|---|---|
| Node.js | 22 LTS (x64) | 22 LTS |
| Python | 3.11+ on PATH | 3.11+ |
| C++ toolchain | Visual Studio 2022 Build Tools, workload "Desktop development with C++" | `sudo apt install build-essential libx11-dev libxkbfile-dev libsecret-1-dev` |
| Git | Git for Windows | distro git |

Native modules (node-pty, native-keymap, @parcel/watcher, drivelist) compile during install.

## Build and run

```bash
npm install                  # installs + compiles native modules
npm run download:plugins     # fetches VS Code built-ins from open-vsx.org into ./plugins
npm run build                # tsc for @murayon/core, Theia rebuild:electron + esbuild bundle
npm start                    # Electron app
```

Development loop: `npm run watch` in one terminal (recompiles the extension), then `npm run build -w @murayon/studio-electron` and restart after frontend changes. Theia's `--mode development` keeps source maps.

Browser target (same app in a browser tab): `npm run build:browser && npm run start:browser` → http://localhost:3000. Used for CI and screenshot inspection. **Note:** after building the browser target, run `npm run build` again before `npm start`, because the two targets rebuild native modules for different runtimes (Node vs Electron).

## Tests

```bash
npm test         # compiles src/common + src/node specs and runs mocha
npm run lint     # strict type check
npm run licenses # dependency license audit; exits non-zero on anything unreviewed
```

Current suites: manifest schema/validation/templates, name validation, workspace registry invariants, compute parsing, and an integration test that queries the real host through `ComputeServiceImpl`.

UI checks (manual or Playwright against the browser build): app loads without console errors; theme applied; title-row bar; workspace switch via `Ctrl+Alt+1..9`; open file; terminal runs commands; manifest init + validation reported in Problems and status bar.

## Packaging

```bash
npm run package
```

Produces `applications/electron/dist/MURAYON-Studio-<ver>-win-x64.exe` (NSIS) on Windows, and AppImage + .deb on Linux. Build each OS on that OS (or in CI runners). Plugins in `./plugins` are copied into the installer so language features work offline. Production bundle: `npm run build:prod -w @murayon/studio-electron` before packaging.

## Keyboard

| Action | Keys |
|---|---|
| Command palette | Ctrl+Shift+P / F1 |
| Go to file | Ctrl+P |
| Switch workspace | Ctrl+Alt+W, or Ctrl+Alt+1 … 9 |
| Run build task | Ctrl+Shift+B |
| New terminal | Ctrl+Shift+` |

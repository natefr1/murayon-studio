# Roadmap

## Phase 1 — Core platform (MK1) — in progress

| Item | Status |
|---|---|
| Theia + Electron desktop app | done (Electron bundle builds; first launch to be verified on Windows) |
| Browser build for CI/inspection | done, verified running |
| MURAYON design system (Graphite/Porcelain themes, type, components) | done |
| Title-row command bar, workspace selector, status bar | done |
| Workspace registry + panels with honest status | done |
| Project system: manifest v1, templates, create/initialize, validation → Problems | done |
| Monaco editor, split editors, search, terminal, tasks, debug UI | done (Theia) |
| Git, grammars, language features | via plugins — run `npm run download:plugins` |
| Compute monitor (CPU/mem/NVIDIA GPU) | done |
| Agent interface contract + panel | done (no connection) |
| Unit + integration tests | 15 passing |
| License audit tooling | done |
| Workspace launcher (startup mode-select screen) | done |
| Installers (NSIS, AppImage, deb) | built by `.github/workflows/release.yml` on tag push |
| Language servers, debuggers, hex editor | bundled via `scripts/plugins.mjs` (Open VSX, per-platform) |
| Remote development over SSH | `@theia/remote` included (Electron) |
| OTA updates (notify / auto / off, stable / beta) | done — see updates.md; needs the feed repo + token |

### Next milestone — MK1.1 (finish Phase 1)
1. Verify the v0.1.1 Windows installer end to end; fix runtime issues found there.
2. Verify each bundled language server/debugger on Windows (clangd needs LLVM installed or downloads it; Go needs the Go toolchain; Java bundles its JRE).
3. SVL extension from the SVL 0.8.7 grammar/LSP/CLI, plus a GitHub Linguist entry so the repo shows SVL.
4. Settings UI page for MURAYON preferences; custom icon set replacing codicons in the activity bar.
5. Playwright UI test suite in CI against the browser build.

## v0.2.0 — Studio redesign (done)
Focus layout, new Studio mark, workspace launcher shows only built workspaces, **One-click Run** (Ctrl+F5; Python/venv, JS/TS, Go, Rust/Cargo, C/C++, Java, shell, PowerShell, npm scripts, Make; custom commands via `murayon.run.commands`), **Project Overview** (git state, recent files, notes, TODO/FIXME scan), **Notes beside code** (`notes/files/<path>.md`, Ctrl+Alt+N) and a dated log (`notes/log.md`), installer closes running copies before updating.

## Phase 2 — Scientific computing
Python env manager (venv/conda/uv detection), Jupyter notebooks (Theia notebook + ipykernel), KaTeX math in Markdown, Pint unit-aware calculations, plots, background execution, result persistence, SQLite app database.

## Phase 3 — Engineering simulation
STEP/STL import + vtk.js viewport, material library with sourced properties, SimConfig format, Gmsh adapter, first solver adapter (Elmer or FEniCSx), job manager with isolated workers, result viewer, parameter sweeps, **benchmark against analytical solutions in CI**.

## Phase 4 — Engineering design
Open CASCADE kernel (via OCP/pythonOCC worker or WASM), sketcher with constraints, features, assemblies, CAD → simulation, STEP/IGES/STL/DXF export.

## Phase 5 — Electronics and robotics
ngspice, Verilog/VHDL toolchain, KiCad interop, URDF/MJCF viewer, MuJoCo, ROS 2 bridge.

## Phase 6 — AI and distributed computing
Agent endpoints (Theia AI spike), MCP tool server, scopes + audit, JARED interfaces, SSH compute workers, distributed scheduling.

## Phase 7 — Laboratory
Serial/SCPI/MQTT device adapters with interlocks, acquisition, measured-vs-predicted comparison.

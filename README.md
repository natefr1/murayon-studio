# MURAYON Studio

Engineering, research and software development environment — MURAYON Corporation. Proprietary.

**Status: MK1 v0.1.0 — Phase 1 (core platform).** Studio Code is usable. Every other workspace is present in the shell with its real status shown; none of them contain simulated tools or sample results.

## Quick start

Prerequisites: Node.js 22 LTS, Git, Python 3, a C++ toolchain (Windows: Visual Studio Build Tools with "Desktop development with C++"; Linux: `build-essential libx11-dev libxkbfile-dev libsecret-1-dev`).

```bash
npm install
npm run download:plugins   # VS Code built-ins: Git, grammars, TS/JSON/Markdown language features
npm run build              # core extension + Electron app
npm start                  # launches MURAYON Studio
```

Browser build (headless testing / UI inspection): `npm run build:browser && npm run start:browser` then open http://localhost:3000.

Tests: `npm test` · License check: `npm run licenses` · Installers: `npm run package` (output in `applications/electron/dist`).

## Layout

```
applications/electron   Desktop product (Theia + Electron)
applications/browser    Same app as a browser build, for CI and UI inspection
applications/academy    MURAYON Academy desktop app (docs/academy.md)
packages/murayon-base   Shared themes, brand mark, OTA updater (Studio + Academy)
packages/murayon-academy Academy extension: lessons, runner, progress, projects, tutor
academy-content/        Academy course packages
packages/murayon-core   MURAYON extension: design system, workspaces, project system,
                        compute monitor, agent interfaces
docs/                   Architecture, decisions, specs, roadmap
scripts/                Build helpers, license audit
```

## Documentation

| | |
|---|---|
| [Architecture](docs/architecture.md) | Process model, service boundaries, how the pieces fit |
| [Technology decisions](docs/decisions.md) | What was chosen and why, with rejected alternatives |
| [Development setup, build, test, packaging](docs/setup.md) | Everything to get from clone to installer |
| [Project file format](docs/project-format.md) | `.murayon/project.json` v1 spec |
| [Workspaces and extensions](docs/extensions.md) | Workspace interface, extension points, writing an extension |
| [Solver integration](docs/solver-integration.md) | Adapter contract for simulation engines (Phase 3 design) |
| [AI integration](docs/ai-integration.md) | Agent endpoints, permissions, audit (Phase 6 design) |
| [Security model](docs/security.md) | Trust, IPC, process isolation, hardware interlocks |
| [Design system](docs/design-system.md) | Palette, type, density, components |
| [Third-party licensing](docs/licensing.md) | License review and obligations |
| [OTA updates](docs/updates.md) | Update feed, settings, shipping a release |
| [Roadmap](docs/roadmap.md) | Phases and the next milestone |
| [MURAYON Academy](docs/academy.md) | The coding-academy app built on the Studio platform |

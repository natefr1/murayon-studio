# Technology decisions

Each entry: decision, why, what was rejected. Add new entries at the bottom; never rewrite old ones — supersede them.

### D1 — Eclipse Theia 1.77.1 as the platform
Theia gives a real IDE today: Monaco, terminals, LSP/DAP through VS Code extensions, tasks, SCM, search, layout persistence, preferences, keybindings and a dependency-injected extension model. It is vendor-neutral (Eclipse Foundation) and its license allows proprietary products built from separate modules.
Rejected: *VS Code fork* (huge rebase burden, Microsoft branding/marketplace terms), *custom Electron shell* (years of work to reach parity on editors, debugging and extensions), *Tauri* (no IDE framework; would mean writing all of the above).

### D2 — Electron 45.4.1 (pinned to Theia's peer version)
Desktop distribution on Windows and Linux with one codebase; Theia's supported runtime. Pinned exactly because native modules (node-pty, keymap, file watcher) are rebuilt against it.

### D3 — Native ES modules
Theia 1.77 ships as ESM. `@murayon/core` is `"type": "module"`, compiled by `tsc` with `module: node16` and `jsx: react-jsx`. Relative imports carry `.js` suffixes.

### D4 — Strict TypeScript, IO-free `common` layer
Everything that can be pure (schemas, validation, registries, parsers) lives in `src/common` and is unit-tested without a browser or Electron. Frontend/backend code is a thin shell around it.

### D5 — Manifest-optional projects
Any folder opens and works. `.murayon/project.json` adds engineering metadata; it is never required and never written without an explicit command. JSON (not SQLite) so projects stay diffable, mergeable and readable outside Studio.

### D6 — Workspaces as registered descriptors with explicit status
Status (`available` / `partial` / `planned`) is data, unit-tested (a planned workspace cannot claim available capabilities). The UI renders it everywhere a workspace appears.

### D7 — Language support through VS Code extensions (Open VSX)
Git, grammars and language servers come from the `eclipse-theia.builtin-extension-pack` and per-language extensions (clangd, rust-analyzer, Pyright-family, gopls, Java). Downloaded at build time by `npm run download:plugins`; bundled into the installer so they work offline.

### D8 — No telemetry, no account
No analytics packages. (Superseded in part by D12: updates are opt-out OTA, anonymous.) The only network access is user-initiated (extension search in the Extensions view, git remotes).

### D9 — Compute monitoring: Node `os` + `nvidia-smi`
Zero native dependencies, works on Windows and Linux. GPU data is shown only if `nvidia-smi` answers; otherwise the UI states why. AMD/Intel GPU probes are future adapters.

### D10 — Simulation through out-of-process solver adapters (design, Phase 3)
Solvers (Gmsh, Elmer, FEniCSx, OpenFOAM, CalculiX…) run as separate processes behind one adapter contract. Keeps GPL solvers at arm's length (separate programs communicating through files/CLI), isolates crashes, and lets jobs move to remote nodes unchanged. See `solver-integration.md`.

### D11 — Agents are external
Studio defines endpoints, scopes, confirmations and audit; JARED/JASPER/IRIS/FORGE live in the user's own infrastructure. Theia's own AI packages (`@theia/ai-*`, which support OpenAI-compatible endpoints, Ollama and MCP) are the leading candidate for the Phase 6 transport and will be evaluated then.

### D12 — OTA updates via electron-updater + public feed repo
Updates come from GitHub Releases of a public, installer-only repo so the app needs no embedded credentials. Modes `notify` (default), `auto` and `off`; `stable`/`beta` channels. Rejected: a private repo with an embedded token (token leaks with the installer); a self-hosted server (more infrastructure for no benefit yet; the `generic` provider can switch to Cloudflare R2 later by changing `publish`).

### D13 — `@murayon/base` shared by Studio and MURAYON Academy
Themes, brand mark and the OTA updater moved out of `@murayon/core` into `@murayon/base`. Theia collects `theiaExtensions` from every dependency transitively, so a second app depending on `@murayon/core` would load Studio's whole UI. Rejected: copying the theme and updater into the Academy (two sources of truth).


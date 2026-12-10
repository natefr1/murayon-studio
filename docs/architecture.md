# Architecture

## Layers

```
┌──────────────────────────── Electron main process ────────────────────────────┐
│ window management, native menus, file dialogs, single-instance lock           │
└───────────────┬───────────────────────────────────────────────┬───────────────┘
                │ IPC (contextIsolation, preload)                │ spawn
┌───────────────▼──────────── Renderer (frontend) ───┐   ┌──────▼──────── Backend (Node) ───────────┐
│ Theia shell (Lumino docking layout)                │   │ Theia backend services                    │
│  ├ Monaco editors, xterm terminals, Problems, SCM  │   │  ├ filesystem, file watcher (@parcel)     │
│  ├ VS Code plugin host UI                          │◄─►│  ├ terminals (node-pty), processes, tasks │
│  └ @murayon/core frontend                          │ RPC  ├ plugin host processes (sandboxed)    │
│     theme · top bar · workspaces · project system  │ (WS) └ @murayon/core backend: compute monitor │
│     Home · Agents panel · status bar               │   └──────────────┬───────────────────────────┘
└────────────────────────────────────────────────────┘                  │ future: spawn / SSH
                                                         ┌──────────────▼───────────────────────────┐
                                                         │ Workers (Phase 3+): solver adapters,       │
                                                         │ Python kernels, remote nodes. Separate    │
                                                         │ processes; a crash never takes down Studio│
                                                         └───────────────────────────────────────────┘
```

Frontend and backend talk over Theia's JSON-RPC channel. In Electron both run locally and the backend listens only on a loopback socket protected by a per-session token.

## @murayon/core

| Folder | Runs in | Contents |
|---|---|---|
| `src/common` | both + tests | Pure, IO-free logic and contracts: workspace model and registry, manifest schema/validation/templates, compute RPC contract, agent interfaces. All unit-tested. |
| `src/node` | backend | `ComputeServiceImpl` (CPU/memory via `os`, NVIDIA GPU via `nvidia-smi`), RPC binding. |
| `src/browser` | frontend | Theme registration, title-row command bar, workspace service + panels, project service (manifest load, validate → Problems, create/initialize), Home, Agents panel, commands/menus/keybindings, status bar items, CSS. |

### Services

- **WsService** — registry of workspaces, active workspace (persisted per window in `StorageService`), context key `murayonWorkspace` for `when` clauses, `switch(id)` activates the workspace's panel. Extensions call `register(def)`.
- **ProjectService** — follows the first workspace root; reads `.murayon/project.json` with `FileService`, re-validates on file change, publishes issues to the Problems view (owner `murayon-manifest`). Creates projects from templates; initializes a manifest into an existing folder without overwriting anything. Folders without a manifest stay ordinary folders.
- **ComputeClient** — shared poller for the backend compute monitor; reference-counted (`use()`), paused while the window is hidden.

### Why workspaces are panels, not separate apps

A workspace is a layout + a set of contributions inside one shell. Switching is instant, editors stay open, and a project can use several workspaces at once (a firmware file next to a simulation result). Heavy engines are loaded lazily by the workspace that needs them (see `solver-integration.md`), so a workspace that is never opened costs nothing.

## Persistence

| What | Where |
|---|---|
| Window layout, open editors, panel sizes | Theia layout restorer (per workspace, local storage) |
| Active MURAYON workspace | `StorageService` key `murayon.activeWorkspace` |
| User settings | `~/.theia/settings.json` (Studio-wide), `.theia/settings.json` (per folder) |
| Project metadata | `<project>/.murayon/*.json` — plain files, documented, usable without Studio |
| Application database (planned) | SQLite in the user data dir for indexes, job history and audit logs (Phase 2/3). Never the source of truth for project data. |

## Performance rules

- No engine is loaded at startup. Workspace panels for planned workspaces are static React views.
- Polling only while visible; RPC payloads are small snapshots.
- Long work goes to separate processes (tasks, terminals, future solver workers), never the renderer or the backend event loop.

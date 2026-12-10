# Workspaces and extensions

MURAYON Studio has two extension mechanisms.

| | Theia extensions (native) | VS Code extensions (plugins) |
|---|---|---|
| Use for | New workspaces, editors, viewports, solver adapters, deep UI | Languages, debuggers, linters, formatters, themes |
| Runs in | Studio's frontend/backend, full API access | Isolated plugin host process |
| Installed | Built into the application (npm workspace package) | `./plugins` at build time, or Extensions view at runtime |
| Trust | First-party / reviewed only | Sandboxed by the VS Code API surface |

## Registering a workspace

```ts
import { WsService } from '@murayon/core/lib/browser/ws-service.js';

@injectable()
export class QuantumContribution implements FrontendApplicationContribution {
    @inject(WsService) ws!: WsService;
    initialize() {
        this.ws.register({
            id: 'quantum', label: 'Quantum', icon: 'symbol-event', status: 'partial', phase: 0, order: 100,
            summary: 'Quantum circuit design and simulation.',
            caps: [{ name: 'Circuit editor', status: 'available' }, { name: 'Hardware backends', status: 'planned' }]
        });
    }
}
```

Rules:
- `status` must be truthful. A capability is `available` only if it works end to end. Unit tests in core enforce that a `planned` workspace has no `available` capabilities; extensions should add the same test.
- The workspace contributes its own left-panel widget (id `murayon.ws.<id>`) or reuses the generic status panel through the `murayon.ws` widget factory.
- Commands go under category `MURAYON` or the workspace label; use the `murayonWorkspace` context key in `when` clauses to scope keybindings and menus to the workspace.
- Load heavy dependencies lazily (`await import(...)`) on first use, not at module load.

## Extension points (current and planned)

| Point | Status | Mechanism |
|---|---|---|
| Workspaces | available | `WsService.register` |
| Commands, menus, keybindings, toolbar actions | available | Theia `CommandContribution`, `MenuContribution`, `KeybindingContribution` |
| Editors and file formats | available | Theia `OpenHandler` + `WidgetFactory` |
| Languages | available | VS Code extension (TextMate grammar + language server) |
| Project templates | available (built-in list) | `TEMPLATES` in `common/manifest.ts`; becomes a registry in Phase 2 |
| Simulation engines | planned (Phase 3) | `SolverAdapter` — see solver-integration.md |
| Visualizations | planned (Phase 3) | result-viewer registry keyed by dataset type |
| Hardware interfaces | planned (Phase 7) | `DeviceAdapter` with mandatory interlock |
| AI integrations | planned (Phase 6) | `AgentEndpoint` adapters — see ai-integration.md |

## Extension manifest

Native extensions are npm packages with a `theiaExtensions` entry (see `packages/murayon-core/package.json`). MURAYON-specific metadata will be added under a `murayon` key: `{ "apiVersion": 1, "workspaces": [...], "permissions": [...] }`, checked at startup against the running Studio's API version.

## SVL

SVL gets first-class support as a VS Code-format extension wrapping its existing grammar, compiler CLI and language server — no syntax is invented here. Needed from the SVL repository: TextMate (or tree-sitter) grammar, file extensions, LSP server command, compiler CLI invocation. Once available it becomes `extensions/svl` in this repo and ships in `./plugins`.

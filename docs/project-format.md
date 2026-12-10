# Project file format — v1

A MURAYON project is an ordinary folder. Studio metadata lives in `.murayon/`:

```
<project>/
├── .murayon/
│   ├── project.json     manifest (this spec) — commit it
│   ├── workspace.json   per-project UI state hints — commit optional
│   └── settings.json    project settings overrides — commit it
└── …your files…
```

The folder layout created by templates (`design/`, `simulations/`, …) is a convention, never a requirement. Studio locates everything through manifest paths.

## project.json

```json
{
  "schemaVersion": 1,
  "id": "5d0c…",                         // UUID, stable for the life of the project
  "name": "Generator-MK1",
  "type": "mixed",                       // software | engineering | research | mixed
  "description": "optional",
  "created": "2026-12-10T08:00:00.000Z",
  "workspaces": ["code", "cad", "physics"],
  "units": { "system": "SI", "length": "m", "mass": "kg", "time": "s", "temperature": "K", "angle": "rad" },
  "dependencies": [{ "name": "gmsh", "version": ">=4.13", "kind": "tool" }],
  "models":       [{ "id": "rotor", "path": "design/geometry/rotor.step", "kind": "step" }],
  "simulations":  [{ "id": "flux-01", "path": "simulations/configurations/flux-01.json", "solver": "elmer" }],
  "research":     { "tags": ["generator"], "notes": "research/index.md" },
  "compute":      { "minRamGb": 16, "gpu": true, "remote": ["lab-node-1"] },
  "extensions":   [{ "id": "murayon.physics", "version": "^0.3" }],
  "history":      [{ "time": "…", "event": "Project created from template 'invention'", "by": "user" }]
}
```

### Rules (enforced by `validate()` in `src/common/manifest.ts`)

| Field | Rule | Severity |
|---|---|---|
| `schemaVersion` | must equal 1; a larger number means "made by a newer Studio" | error |
| `id`, `name`, `created` | required; `created` is ISO-8601 | error |
| `type` | one of the four types | error |
| `workspaces` | array of ids; unknown ids (missing extension) | error if not array; warning if unknown |
| `units` | all five base units present; `system` ∈ SI/imperial/custom | error |
| `models[]`, `simulations[]` | `id` + `path` strings | error |
| … `path` | relative and inside the project (no `..`, no absolute/drive paths) | warning |
| `history[]` | `time` + `event` | error |

Issues appear in the Problems view and the status bar. A manifest with only warnings is loaded normally.

### `by` in history
`"user"`, an agent id (`"jared"`), or a tool id (`"solver.elmer"`). Combined with provenance tags (`assumption`, `theory`, `simulation`, `ai-suggestion`, `measurement`) this is how an invention keeps a traceable history from concept to validated prototype.

## Versioning

Additive, optional fields do not bump `schemaVersion`. Renames, removals or meaning changes bump it, and Studio ships a migrator `vN → vN+1` that writes a backup first. Older Studios refuse newer manifests with a clear error rather than silently dropping fields.

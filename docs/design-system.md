# Design system

Source of truth: `packages/murayon-core/src/browser/theme.ts` (colors, as VS Code theme JSON so editors, terminals and extensions share them) and `style/index.css` (type, density, geometry, components).

## Principles
Dense, quiet, precise. Graphite surfaces, one accent, hairline borders, no decorative glow or gradients. Status is always explicit (pills and dots), never implied by styling.

## Color — MURAYON Graphite (dark)

| Token | Hex | Use |
|---|---|---|
| g0 | `#0e0f11` | title row, activity bar, status bar |
| g1 | `#121315` | side bars, panels, terminal |
| g2 | `#16171a` | editor |
| g3 | `#1c1d21` | raised: inputs, menus, widgets |
| g4 | `#24262b` | strong borders |
| line | `#222428` | hairlines |
| t0 / t1 / t2 | `#e6e7ea` / `#a9adb6` / `#70747d` | text primary / secondary / tertiary |
| accent | `#7ea6e0` | focus, active tab, cursor, progress — the only accent |
| ok / warn / err | `#6fbf8a` / `#d9a95b` / `#e07474` | status only |

Light theme **MURAYON Porcelain** mirrors the roles with neutral whites and accent `#2f5fa8` (AA contrast on white).

## Type
UI: Inter → SF Pro → Segoe UI Variable → system-ui, 12.5px base. Code: JetBrains Mono → Cascadia Code → Consolas, 13px. Section labels: 10.5–11px, uppercase, 0.08em tracking. Numbers in meters and status use tabular mono.

## Geometry
Radius 5px (controls), 8px (floating surfaces). Title row 32px, editor tabs 32px, activity items 40px.

## Glass
Only on floating layers (command palette, menus, notifications, dialogs): `backdrop-filter: saturate(140%) blur(14px)`, translucent fill, 1px hairline, soft shadow.

## Components
- **Title row:** wordmark · menu · project chip · workspace selector · centered command search · go-to-file / search · run / build / simulate (disabled until implemented) · compute chip · agent chip.
- **Status pill:** AVAILABLE (green outline), PARTIAL (amber), PLANNED (grey).
- **Status dot:** filled = available, amber = partial, outlined = planned/off.
- **Meter:** 4px track, accent fill, tabular value on the right.

## Layout — "Focus" (v0.2)
- **Canvas:** the darkest graphite; side bar, editor and panel are rounded cards (10px) with 6px gaps.
- **Top bar (only bar):** emblem (opens Workspaces), project switcher, one search field (files; `>` for commands), Run. On desktop it is also the window drag handle; window controls sit at its right.
- **Rail:** Files, Search, Source Control, Run & Debug, Extensions, plus settings. Pill highlight, no edge bar.
- **Menus:** compact (behind the rail), everything is reachable from search with `>`.
- **Tabs:** pills; the active one is outlined in the accent when focused.
- **Hidden by default:** outline, test explorer, unbuilt workspaces, agent panel.

## Brand
**MURAYON Studio mark:** the MURAYON range with a cursor summit (caret over a text cursor). Large renditions fill the range with a bitstream of 0s and 1s (app icon at 128 px and up, `resources/brand/MURAYON_Studio_bitstream_*.svg|png`); sizes below 48 px and all in-app marks use the solid range (`MURAYON_Studio_solid_*`), because the digits become noise when small. Dark mode: Bone `#eeebe4` + glacier `#9ec3d8`. Light mode: ink `#0e0e10` + steel `#6e9bb8`. Generator: brand files are produced from the same vector paths as `brand.tsx`.

## Mathematics view
The Mathematics workspace is a main-area view with its own left navigation (Calculator, Blueprint, Graph, Finance, Probability, Formulas). It uses the same tokens: graphite cards (`--mu-card`, 12 px radius, hairline border), bone text, and the glacier accent (`--mu-mark-peak`) for primary results, active navigation and the main chart series. Numbers are set in the mono face with tabular figures. Green/red are used only for gains/losses and pass/fail. Every simulation shows an **Assumptions** block; results state whether they are exact, symbolic or numerical. Styles live in `packages/murayon-core/src/browser/style/math.css` with the `mx-` prefix.

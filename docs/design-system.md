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

## Brand
Emblem: two-peak "M" range with the summit lifted above it — vector trace of `resources/brand/MURAYON_Emblem_*.png` (`brand.tsx`). Dark mode: Bone body `#eeebe4` + glacier summit `#9ec3d8` (Basalt Signature). Light mode: ink `#0e0e10` + steel `#6e9bb8`. App icon: the dark-mode emblem on a graphite tile. Wordmark: **MURAYON** (650 weight, 0.16em) + STUDIO (400, 0.22em, secondary color).

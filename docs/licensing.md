# Third-party licensing review

Run `npm run licenses` for the live audit (fails on any unreviewed license). Snapshot at v0.1.0: ~1,100 packages.

| License | Count | Obligation | Status |
|---|---|---|---|
| MIT, ISC, BSD-2/3, Apache-2.0, 0BSD, BlueOak, CC0, Unlicense, Python-2.0, WTFPL | ~1,040 | keep notices | OK — retained in package dirs |
| EPL-2.0 (Theia, 47 packages) | 47 | Modified EPL files must be published under EPL. Separate modules may be proprietary. | OK — Theia used unmodified; MURAYON code lives in separate packages. **Do not patch Theia sources in place**; use DI rebinding or upstream contributions. |
| CC-BY-4.0 (`@vscode/codicons`) | 1 | Attribution | Done in THIRD_PARTY_NOTICES.md |
| OFL-1.1 + MIT (`font-awesome`) | 1 | Notice; fonts not sold alone | Done |
| LGPL-2.1+ (`jschardet`, via Theia) | 1 | Allow replacement/relinking; provide source | Shipped unpacked (`asar: false`) so it is replaceable; source offer in notices. Revisit if production bundling inlines it. |
| MPL-2.0 OR Apache-2.0 (`dompurify`) | 1 | — | Used under Apache-2.0 |
| none declared (`buffers`, `union`) | 2 | — | Build-time only (`@theia/cli`), not shipped |

## Runtime components not from npm
- **Electron/Chromium:** MIT + Chromium notices (`LICENSES.chromium.html`, shipped by electron-builder).
- **VS Code built-in extensions** (Open VSX `eclipse-theia.builtin-extension-pack`): MIT. Excluded Microsoft auth/GitHub extensions.

## Future engines — decisions needed before integration
| Engine | License | Plan |
|---|---|---|
| Open CASCADE | LGPL-2.1 + OCCT exception | Dynamic link via separate process or shared library; acceptable |
| Gmsh | GPL-2.0+ | Run as separate executable only (or buy commercial license) |
| Elmer FEM | GPL-2.0 (solver), LGPL (some libs) | Separate process only |
| OpenFOAM | GPL-3.0 | Separate process only |
| FEniCSx | LGPL-3.0 | Python process; acceptable |
| CalculiX | GPL-2.0 | Separate process only |
| ngspice | BSD-3 | OK |
| Verilator | LGPL-3.0 / Artistic-2.0 | Separate tool |
| Yosys | ISC | OK |
| MuJoCo | Apache-2.0 | OK |
| vtk.js / VTK | BSD-3 | OK |
| KiCad | GPL-3.0 | File-format interop only, no linking |

"Separate process" means Studio launches the unmodified program and exchanges files/CLI arguments, keeping MURAYON code a separate work. Get legal sign-off before redistributing any GPL binary inside the installer (it requires offering its source).

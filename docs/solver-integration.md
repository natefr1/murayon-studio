# Solver integration (Phase 3 design)

Status: **design only.** No solver is integrated in MK1, and the UI says so.

## Contract

```ts
interface SolverAdapter {
  id: string;                          // 'elmer', 'fenicsx', 'openfoam', 'gmsh'
  detect(): Promise<ToolInfo | undefined>;   // path + exact version, or undefined
  physics: PhysicsKind[];              // what it can solve
  validate(cfg: SimConfig): Issue[];   // reject incomplete BCs/materials/units before running
  prepare(cfg: SimConfig, dir: string): Promise<JobSpec>;  // writes native input files
  parseProgress(line: string): Progress | undefined;       // residuals, time steps
  collect(dir: string): Promise<ResultSet>;                 // reads native output (VTU, CSV…)
}
```

- Adapters run in the backend; solvers run as **separate OS processes** in a job directory. A solver crash ends a job, never Studio.
- The same `JobSpec` runs locally or on a remote node over SSH (Phase 6) — the adapter does not care where.
- GPL solvers stay separate programs that communicate through files and command lines. Studio never links them.

## SimConfig (stored in `simulations/configurations/*.json`)

Geometry reference, mesh settings, materials (with source of each property), boundary and initial conditions, solver settings, units, and the provenance of every value (user assumption, datasheet, measured).

## Result record (written next to results, immutable)

Every run records: solver id and exact version, command line, config hash, mesh statistics, numerical method, convergence status and final residuals, wall time, host, warnings, and the physical assumptions/limitations declared in the config. Results without a record are not displayed as simulation results.

## Integrity rules

- Never substitute an analytical estimate for solver output. If a solver fails, the UI shows the failure.
- Energy accounting views must show input, output, losses and stored-energy change with their sum; a non-zero balance is presented as numerical/modelling error to investigate, not as a finding.
- Each first adapter ships with a benchmark that compares against an analytical solution or published reference (e.g. Elmer/FEniCSx: 1-D steady conduction and the magnetic field of a long straight conductor) and fails CI if outside tolerance.

## First targets

1. Gmsh (meshing) via its CLI/Python API.
2. Elmer FEM (electromagnetics + heat) or FEniCSx (Python, flexible) — choose after a spike on Windows packaging.
3. Result viewer: VTU via vtk.js in a Studio editor tab.

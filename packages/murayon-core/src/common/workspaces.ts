/**
 * Workspace model. A "workspace" in MURAYON Studio is a mode of the single
 * application (Code, CAD, Physics ...), not a separate program.
 *
 * Every workspace carries an honest implementation status. The UI must show
 * that status; nothing planned is ever presented as working.
 */

export type WsStatus = 'available' | 'partial' | 'planned';

export interface WsDef {
    /** Stable id, used in manifests (`workspaces: [...]`) and persisted layout. */
    id: string;
    label: string;
    /** codicon id, without the `codicon-` prefix. */
    icon: string;
    status: WsStatus;
    /** Roadmap phase in which the workspace becomes functional. */
    phase: number;
    summary: string;
    /** Concrete capabilities, each with its own status. */
    caps: WsCap[];
    /** Sort order in the selector and activity bar. */
    order: number;
}

export interface WsCap {
    name: string;
    status: WsStatus;
    note?: string;
}

/** The built-in workspace set. Extensions may register more through WsRegistry. */
export const BUILTIN_WS: WsDef[] = [
    {
        id: 'code', label: 'Code', icon: 'code', status: 'partial', phase: 1, order: 10,
        summary: 'Write, run and debug code in any language.',
        caps: [
            { name: 'Monaco editor, split editors, project-wide search', status: 'available' },
            { name: 'Integrated terminals', status: 'available' },
            { name: 'Tasks and build output', status: 'available' },
            { name: 'Debug Adapter Protocol (breakpoints, debug console)', status: 'available', note: 'Needs a debug adapter extension per language.' },
            { name: 'One-click Run for files and projects', status: 'available' },
            { name: 'Git integration', status: 'available', note: 'Bundled Git plugin; needs Git installed.' },
            { name: 'Language intelligence (LSP)', status: 'available', note: 'Bundled servers for C/C++, Rust, Python, Go, Java, Shell, TS/JS.' },
            { name: 'SVL first-class support', status: 'planned', note: 'Waiting on the SVL compiler / grammar / language server sources.' },
            { name: 'Hex editor and binary inspection', status: 'available', note: 'Bundled Hex Editor plugin.' },
            { name: 'Remote development over SSH', status: 'partial', note: 'Theia remote (desktop app).' }
        ]
    },
    {
        id: 'cad', label: 'CAD', icon: 'package', status: 'planned', phase: 4, order: 20,
        summary: 'Parametric B-rep modeling on an Open CASCADE kernel.',
        caps: [
            { name: 'STEP / IGES / STL import and 3D viewport', status: 'planned', note: 'Phase 3 (needed for simulation).' },
            { name: 'Sketching, constraints, features, assemblies', status: 'planned' },
            { name: 'Drawings, BOM, mass properties', status: 'planned' }
        ]
    },
    {
        id: 'physics', label: 'Physics', icon: 'pulse', status: 'planned', phase: 3, order: 30,
        summary: 'Multiphysics simulation through solver adapters (Gmsh, Elmer, FEniCSx, OpenFOAM ...).',
        caps: [
            { name: 'Simulation configuration format', status: 'planned' },
            { name: 'Gmsh meshing adapter', status: 'planned' },
            { name: 'First solver adapter + benchmark validation', status: 'planned' }
        ]
    },
    {
        id: 'electronics', label: 'Electronics', icon: 'circuit-board', status: 'planned', phase: 5, order: 40,
        summary: 'Schematics, SPICE, HDL and embedded development.',
        caps: [
            { name: 'ngspice adapter', status: 'planned' },
            { name: 'Verilog / VHDL toolchain (Verilator, Yosys, Icarus)', status: 'planned' },
            { name: 'KiCad file interop', status: 'planned' }
        ]
    },
    {
        id: 'math', label: 'Mathematics', icon: 'symbol-operator', status: 'partial', phase: 2, order: 50,
        summary: 'Calculator, live math blueprints, graphing, finance and probability.',
        caps: [
            { name: 'Scientific calculator (64-digit, units, matrices, variables)', status: 'available' },
            { name: 'Symbolic math (derivatives, integrals, exact solve, limits, series)', status: 'available' },
            { name: 'Math Blueprint node editor with live evaluation', status: 'available' },
            { name: 'Graphing with sliders, trace and roots', status: 'available' },
            { name: 'Finance: futures, stocks, growth, loans, expectancy, trade statistics', status: 'available' },
            { name: 'Probability: distributions, combinatorics, streaks, Monte Carlo, evaluation simulator', status: 'available' },
            { name: 'Formula library with solve-for-any-variable', status: 'available' },
            { name: 'Step-by-step solutions', status: 'planned' },
            { name: 'Jupyter-compatible notebooks / Python', status: 'planned' }
        ]
    },
    {
        id: 'robotics', label: 'Robotics', icon: 'hubot', status: 'planned', phase: 5, order: 60,
        summary: 'Robot models (URDF/MJCF), kinematics, MuJoCo and ROS 2.',
        caps: [{ name: 'URDF / MJCF viewer', status: 'planned' }, { name: 'MuJoCo adapter', status: 'planned' }]
    },
    {
        id: 'research', label: 'Research', icon: 'book', status: 'partial', phase: 2, order: 70,
        summary: 'Notes beside your code, a dated project log, and research files.',
        caps: [
            { name: 'Notes beside code (one note per file)', status: 'available' },
            { name: 'Dated project log', status: 'available' },
            { name: 'Markdown editing (Obsidian-compatible plain files)', status: 'available' },
            { name: 'Markdown preview / LaTeX rendering', status: 'partial', note: 'Preview via built-in markdown plugin; LaTeX math planned.' },
            { name: 'Experiment log and hypothesis tracking', status: 'planned' },
            { name: 'PDF annotation and citations', status: 'planned' }
        ]
    },
    {
        id: 'compute', label: 'Compute', icon: 'server', status: 'partial', phase: 1, order: 80,
        summary: 'Live CPU, memory and GPU for this machine.',
        caps: [
            { name: 'CPU and memory monitoring', status: 'available' },
            { name: 'NVIDIA GPU / VRAM / temperature monitoring', status: 'available', note: 'Requires nvidia-smi on PATH.' },
            { name: 'Isolated job runner and queue', status: 'planned', note: 'Phase 3.' },
            { name: 'SSH compute workers', status: 'planned', note: 'Phase 6.' }
        ]
    },
    {
        id: 'lab', label: 'Laboratory', icon: 'plug', status: 'planned', phase: 7, order: 90,
        summary: 'Instrument adapters (serial, SCPI, MQTT) behind explicit hardware authorization.',
        caps: [{ name: 'Measurement acquisition', status: 'planned' }, { name: 'Measured vs. predicted comparison', status: 'planned' }]
    }
];

/** Small, pure registry. The frontend wraps it in an injectable service. */
export class WsRegistry {
    private map = new Map<string, WsDef>();

    constructor(defs: WsDef[] = []) {
        defs.forEach(d => this.add(d));
    }

    add(def: WsDef): void {
        if (!/^[a-z][a-z0-9.-]*$/.test(def.id)) {
            throw new Error(`Invalid workspace id '${def.id}'`);
        }
        if (this.map.has(def.id)) {
            throw new Error(`Workspace '${def.id}' is already registered`);
        }
        this.map.set(def.id, def);
    }

    get(id: string): WsDef | undefined {
        return this.map.get(id);
    }

    all(): WsDef[] {
        return [...this.map.values()].sort((a, b) => a.order - b.order);
    }
}

export const statusLabel = (s: WsStatus): string =>
    s === 'available' ? 'Available' : s === 'partial' ? 'Partial' : 'Planned';

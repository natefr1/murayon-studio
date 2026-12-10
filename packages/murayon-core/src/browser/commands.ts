import { Command } from '@theia/core/lib/common/command';

const cat = 'MURAYON';

export namespace Cmd {
    export const newProject: Command = { id: 'murayon.project.new', category: cat, label: 'New Project…' };
    export const initProject: Command = { id: 'murayon.project.init', category: cat, label: 'Initialize Manifest in Current Folder…' };
    export const openManifest: Command = { id: 'murayon.project.openManifest', category: cat, label: 'Open Project Manifest' };
    export const validate: Command = { id: 'murayon.project.validate', category: cat, label: 'Validate Project Manifest' };
    export const switchWs: Command = { id: 'murayon.workspace.switch', category: cat, label: 'Switch Workspace…' };
    export const launcher: Command = { id: 'murayon.launcher', category: cat, label: 'Show Workspace Launcher' };
    export const home: Command = { id: 'murayon.home', category: cat, label: 'Show Home' };
    export const agents: Command = { id: 'murayon.agents', category: cat, label: 'Show Agents' };
    export const build: Command = { id: 'murayon.build', category: cat, label: 'Run Build Task' };
    export const simulate: Command = { id: 'murayon.simulate', category: cat, label: 'Run Simulation' };
}

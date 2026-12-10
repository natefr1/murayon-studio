import { Command } from '@theia/core/lib/common/command';

const cat = 'MURAYON';

export namespace Cmd {
    export const run: Command = { id: 'murayon.run', category: cat, label: 'Run Current File or Project' };
    export const note: Command = { id: 'murayon.notes.open', category: cat, label: 'Open Note for This File' };
    export const log: Command = { id: 'murayon.notes.log', category: cat, label: 'Add Log Entry' };
    export const newProject: Command = { id: 'murayon.project.new', category: cat, label: 'New Project…' };
    export const switchProject: Command = { id: 'murayon.project.switch', category: cat, label: 'Switch Project…' };
    export const initProject: Command = { id: 'murayon.project.init', category: cat, label: 'Initialize Manifest in Current Folder…' };
    export const openManifest: Command = { id: 'murayon.project.openManifest', category: cat, label: 'Open Project Manifest' };
    export const validate: Command = { id: 'murayon.project.validate', category: cat, label: 'Validate Project Manifest' };
    export const switchWs: Command = { id: 'murayon.workspace.switch', category: cat, label: 'Switch Workspace…' };
    export const launcher: Command = { id: 'murayon.launcher', category: cat, label: 'Show Workspaces' };
    export const home: Command = { id: 'murayon.home', category: cat, label: 'Show Project Overview' };
    export const build: Command = { id: 'murayon.build', category: cat, label: 'Run Build Task' };
}

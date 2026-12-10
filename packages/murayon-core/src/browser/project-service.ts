import URI from '@theia/core/lib/common/uri';
import { Emitter } from '@theia/core/lib/common/event';
import { generateUuid } from '@theia/core/lib/common/uuid';
import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import { FileService } from '@theia/filesystem/lib/browser/file-service';
import { WorkspaceService } from '@theia/workspace/lib/browser/workspace-service';
import { ProblemManager } from '@theia/markers/lib/browser/problem/problem-manager';
import { Diagnostic, DiagnosticSeverity, Range } from '@theia/core/shared/vscode-languageserver-protocol';
import { BinaryBuffer } from '@theia/core/lib/common/buffer';
import {
    Issue, MANIFEST_DIR, MANIFEST_FILE, newManifest, parse, ProjectManifest, serialize, Template
} from '../common/manifest.js';
import { WsService } from './ws-service.js';

export interface ProjectState {
    root?: URI;
    manifest?: ProjectManifest;
    issues: Issue[];
    /** true when the folder has no .murayon/project.json (a plain folder — still fully usable). */
    plain: boolean;
}

const OWNER = 'murayon-manifest';

/**
 * Tracks the MURAYON project of the first workspace root. Reads the manifest
 * through FileService, re-validates on change and reports issues to Problems.
 * Folders without a manifest are treated as ordinary folders; nothing is
 * written into them unless the user runs "Initialize".
 */
@injectable()
export class ProjectService {
    @inject(FileService) protected files!: FileService;
    @inject(WorkspaceService) protected wss!: WorkspaceService;
    @inject(ProblemManager) protected problems!: ProblemManager;
    @inject(WsService) protected ws!: WsService;

    state: ProjectState = { issues: [], plain: true };
    private emitter = new Emitter<ProjectState>();
    readonly onChange = this.emitter.event;

    @postConstruct()
    protected init(): void {
        this.wss.onWorkspaceChanged(() => this.load());
        this.wss.roots.then(() => this.load());
        this.files.onDidFilesChange(e => {
            const m = this.manifestUri();
            if (m && e.contains(m)) { this.load(); }
        });
    }

    manifestUri(root = this.state.root): URI | undefined {
        return root?.resolve(MANIFEST_DIR).resolve(MANIFEST_FILE);
    }

    async load(): Promise<void> {
        const roots = await this.wss.roots;
        const root = roots[0]?.resource;
        const prevUri = this.manifestUri();
        if (prevUri) { this.problems.setMarkers(prevUri, OWNER, []); }
        if (!root) {
            this.set({ issues: [], plain: true });
            return;
        }
        const uri = this.manifestUri(root)!;
        if (!(await this.files.exists(uri))) {
            this.set({ root, issues: [], plain: true });
            return;
        }
        const text = (await this.files.read(uri)).value;
        const known = new Set(this.ws.reg.all().map(w => w.id));
        const { manifest, issues } = parse(text, known);
        this.problems.setMarkers(uri, OWNER, issues.map(i => this.toDiag(i, text)));
        this.set({ root, manifest, issues, plain: false });
    }

    private set(s: ProjectState): void {
        this.state = s;
        this.emitter.fire(s);
    }

    private toDiag(i: Issue, text: string): Diagnostic {
        // Point at the top-level key if we can find it; otherwise line 0.
        const key = i.path.split(/[.[]/)[0];
        const lines = text.split(/\r?\n/);
        const line = Math.max(0, lines.findIndex(l => l.includes(`"${key}"`)));
        return {
            range: Range.create(line, 0, line, lines[line]?.length ?? 0),
            severity: i.severity === 'error' ? DiagnosticSeverity.Error : DiagnosticSeverity.Warning,
            source: 'MURAYON manifest',
            message: `${i.path}: ${i.msg}`
        };
    }

    /** Creates `<parent>/<name>` from a template. Fails if the folder already exists. */
    async create(parent: URI, name: string, tpl: Template): Promise<URI> {
        const root = parent.resolve(name);
        if (await this.files.exists(root)) {
            throw new Error(`'${root.path.fsPath()}' already exists`);
        }
        await this.files.createFolder(root);
        for (const d of tpl.dirs) {
            await this.files.createFolder(root.resolve(d));
        }
        await this.writeManifest(root, newManifest(name, tpl, generateUuid()));
        await this.write(root.resolve(MANIFEST_DIR).resolve('workspace.json'), JSON.stringify({ schemaVersion: 1, layout: null }, undefined, 2) + '\n');
        await this.write(root.resolve(MANIFEST_DIR).resolve('settings.json'), '{}\n');
        await this.write(root.resolve('README.md'), `# ${name}\n\nCreated with MURAYON Studio (${tpl.label}).\n`);
        return root;
    }

    /** Adds a manifest to an existing folder (the current root). Never overwrites. */
    async initialize(tpl: Template): Promise<void> {
        const root = this.state.root;
        if (!root) { throw new Error('No folder is open'); }
        if (await this.files.exists(this.manifestUri(root)!)) { throw new Error('This folder already has a MURAYON manifest'); }
        await this.writeManifest(root, newManifest(root.path.base, tpl, generateUuid()));
        await this.load();
    }

    private async writeManifest(root: URI, m: ProjectManifest): Promise<void> {
        await this.write(this.manifestUri(root)!, serialize(m));
    }

    private async write(uri: URI, text: string): Promise<void> {
        await this.files.createFile(uri, BinaryBuffer.fromString(text));
    }
}

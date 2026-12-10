import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import { Emitter } from '@theia/core/lib/common/event';
import { MessageService } from '@theia/core/lib/common/message-service';
import URI from '@theia/core/lib/common/uri';
import { EditorManager } from '@theia/editor/lib/browser/editor-manager';
import { FileService } from '@theia/filesystem/lib/browser/file-service';
import { WorkspaceService } from '@theia/workspace/lib/browser/workspace-service';
import { LOG_FILE, LOG_HEADER, logHeading, newNote, NOTES_DIR, notePathFor, relPath } from '../common/notes.js';

/**
 * Notes beside code: one Markdown note per source file (opened to the right
 * of the code) plus a dated project log. Files live under <root>/notes.
 */
@injectable()
export class NotesService {
    @inject(EditorManager) protected editors!: EditorManager;
    @inject(FileService) protected files!: FileService;
    @inject(WorkspaceService) protected wss!: WorkspaceService;
    @inject(MessageService) protected msg!: MessageService;

    /** Whether the active editor's file already has a note. */
    hasNote = false;
    private changed = new Emitter<boolean>();
    readonly onChange = this.changed.event;

    @postConstruct()
    protected init(): void {
        this.editors.onCurrentEditorChanged(() => this.check());
        this.files.onDidFilesChange(e => { if (e.changes.some(c => c.resource.path.toString().includes(`/${NOTES_DIR}/`))) { this.check(); } });
    }

    private async root(): Promise<URI | undefined> {
        return (await this.wss.roots)[0]?.resource;
    }

    /** Note location for a file, or undefined if the file is outside the project or is a note. */
    async noteFor(file: URI): Promise<{ note: URI; rel: string } | undefined> {
        const root = await this.root();
        if (!root || file.scheme !== 'file') { return undefined; }
        const rel = relPath(root.path.fsPath(), file.path.fsPath());
        const np = rel && notePathFor(rel);
        return np && rel ? { note: root.resolve(np), rel } : undefined;
    }

    private async check(): Promise<void> {
        const uri = this.editors.currentEditor?.editor.uri;
        const n = uri && await this.noteFor(uri);
        const has = !!n && await this.files.exists(n.note);
        if (has !== this.hasNote) { this.hasNote = has; this.changed.fire(has); }
    }

    /** Opens (creating if needed) the note for the active file, to the right of the code. */
    async openForCurrent(): Promise<void> {
        const ed = this.editors.currentEditor;
        if (!ed) { this.msg.info('Open a file first, then add a note beside it.'); return; }
        const n = await this.noteFor(ed.editor.uri);
        if (!n) { this.msg.info('Notes are available for files inside the open project.'); return; }
        if (!(await this.files.exists(n.note))) {
            await this.files.create(n.note, newNote(n.rel));
        }
        await this.editors.open(n.note, { widgetOptions: { mode: 'split-right', ref: ed } });
        this.check();
    }

    /** Appends a dated heading to notes/log.md and puts the cursor under it. */
    async addLogEntry(): Promise<void> {
        const root = await this.root();
        if (!root) { this.msg.info('Open a project folder to keep a log.'); return; }
        const uri = root.resolve(LOG_FILE);
        let text = (await this.files.exists(uri)) ? (await this.files.read(uri)).value : LOG_HEADER;
        text = text.replace(/\s*$/, '\n') + `\n${logHeading()}\n\n`;
        if (await this.files.exists(uri)) { await this.files.write(uri, text); } else { await this.files.create(uri, text); }
        const line = text.split('\n').length - 1;
        await this.editors.open(uri, { selection: { start: { line, character: 0 } } });
    }

    /** Markdown files under notes/, newest first. */
    async list(max = 8): Promise<{ uri: URI; name: string; mtime: number }[]> {
        const root = await this.root();
        if (!root) { return []; }
        const out: { uri: URI; name: string; mtime: number }[] = [];
        const walk = async (dir: URI, depth: number) => {
            if (depth > 6) { return; }
            try {
                const st = await this.files.resolve(dir, { resolveMetadata: true });
                for (const c of st.children ?? []) {
                    if (c.isDirectory) { await walk(c.resource, depth + 1); }
                    else if (c.name.endsWith('.md')) {
                        out.push({ uri: c.resource, name: relPath(root.resolve(NOTES_DIR).path.fsPath(), c.resource.path.fsPath()) ?? c.name, mtime: c.mtime ?? 0 });
                    }
                }
            } catch { /* no notes folder yet */ }
        };
        await walk(root.resolve(NOTES_DIR), 0);
        return out.sort((a, b) => b.mtime - a.mtime).slice(0, max);
    }
}

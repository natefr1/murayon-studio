/**
 * Notes beside code. Plain Markdown under <root>/notes so the folder works as
 * an Obsidian vault and in any editor:
 *   notes/files/<path of source file>.md   one note per source file
 *   notes/log.md                           dated lab / dev log
 */

export const NOTES_DIR = 'notes';
export const FILE_NOTES_DIR = 'notes/files';
export const LOG_FILE = 'notes/log.md';

/** Relative path of a file inside root using forward slashes, or undefined if outside. */
export function relPath(root: string, file: string): string | undefined {
    const norm = (p: string) => p.replace(/\\/g, '/').replace(/\/+$/, '');
    const r = norm(root), f = norm(file);
    const ci = /^[a-zA-Z]:/.test(r); // Windows paths compare case-insensitively
    const starts = ci ? f.toLowerCase().startsWith(r.toLowerCase() + '/') : f.startsWith(r + '/');
    return starts ? f.slice(r.length + 1) : undefined;
}

/** Note path (relative to root) for a source file; undefined for files that are themselves notes. */
export function notePathFor(rel: string): string | undefined {
    if (rel === NOTES_DIR || rel.startsWith(NOTES_DIR + '/')) { return undefined; }
    return `${FILE_NOTES_DIR}/${rel}.md`;
}

export function newNote(rel: string, now = new Date()): string {
    return `# ${rel}\n\n> Notes for \`${rel}\` · created ${now.toISOString().slice(0, 10)}\n\n`;
}

/** Heading for a new log entry, local time, e.g. "## 2026-12-10 15:46". */
export function logHeading(now = new Date()): string {
    const p = (n: number) => String(n).padStart(2, '0');
    return `## ${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())} ${p(now.getHours())}:${p(now.getMinutes())}`;
}

export const LOG_HEADER = '# Log\n\nDated entries: what was tried, what happened, what is next.\n';

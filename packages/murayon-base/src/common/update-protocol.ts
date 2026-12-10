/**
 * OTA update contract between the window (frontend) and Electron main.
 *
 * Privacy: a check is one HTTPS request for a small manifest (latest.yml) on
 * the release host. No identifiers, telemetry or usage data are sent. Nothing
 * is downloaded or installed without the mode the user chose.
 */

export const UPDATE_PATH = '/services/murayon/update';

/** off: never contact the server. notify: check, ask before downloading. auto: download in background, install on quit. */
export type UpdateMode = 'off' | 'notify' | 'auto';
export type UpdateChannel = 'stable' | 'beta';

export type UpdatePhase =
    | 'disabled'     // dev build, unsupported package (e.g. .deb), or no update feed configured
    | 'idle'
    | 'checking'
    | 'none'         // up to date
    | 'available'
    | 'downloading'
    | 'ready'        // downloaded, installs on restart
    | 'error';

export interface UpdateState {
    phase: UpdatePhase;
    current: string;
    version?: string;     // offered version
    notes?: string;       // release notes (plain text / markdown)
    percent?: number;     // download progress 0–100
    bytesPerSecond?: number;
    reason?: string;      // why disabled, or error message
    checkedAt?: number;
}

export interface UpdateSettings {
    mode: UpdateMode;
    channel: UpdateChannel;
}

export const UpdateService = Symbol('UpdateService');
export interface UpdateService {
    state(): Promise<UpdateState>;
    configure(s: UpdateSettings): Promise<void>;
    check(): Promise<UpdateState>;
    download(): Promise<void>;
    /** Quits and installs a downloaded update. */
    install(): Promise<void>;
}

export const UpdateClient = Symbol('UpdateClient');
export interface UpdateClient {
    onState(s: UpdateState): void;
}

/** Check interval while the app runs (plus once shortly after start). */
export const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;
export const FIRST_CHECK_DELAY_MS = 15 * 1000;

/** Short human label for the status bar; undefined = show nothing. */
export function updateLabel(s: UpdateState): string | undefined {
    switch (s.phase) {
        case 'available': return `Update ${s.version} available`;
        case 'downloading': return `Downloading ${s.version} ${Math.round(s.percent ?? 0)}%`;
        case 'ready': return `Restart to update to ${s.version}`;
        case 'checking': return 'Checking for updates…';
        case 'error': return 'Update check failed';
        default: return undefined;
    }
}

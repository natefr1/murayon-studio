import { Catalog } from './content.js';
import { Attempt, Store } from './progress.js';
import { TestResult, ToolId } from './langs.js';
export type { TestResult };
import type { Grade4 } from './review.js';

export const ACADEMY_PATH = '/services/murayon/academy';

export interface RunReq {
    ex: string;              // exercise id
    dir: string;             // student folder (files are read from disk)
    reference?: boolean;     // run the reference solution instead (content checks, "show solution" demos)
}

export interface RunRes {
    ok: boolean;             // all tests passed
    phase: 'tools' | 'compile' | 'run' | 'test';
    stdout: string;          // student-visible output (harness lines stripped)
    stderr: string;
    exit: number | null;
    ms: number;
    timedOut: boolean;
    truncated: boolean;
    tests: TestResult[];
    missing?: ToolId[];      // tools not installed
}

export interface Toolchain {
    id: ToolId;
    name: string;
    found: boolean;
    bin?: string;
    version?: string;
    install: string;
    note?: string;
}

export interface GhStatus { connected: boolean; login?: string; name?: string; clientId?: string; }
export interface GhDevice { userCode: string; verifyUrl: string; deviceCode: string; interval: number; expiresIn: number; }
export interface PublishRes { ok: boolean; url?: string; error?: string; }

export type TutorMode = 'teacher' | 'socratic' | 'reviewer' | 'debug' | 'architect' | 'interviewer' | 'examiner' | 'docs' | 'research' | 'career';
export interface ChatMsg { role: 'user' | 'assistant'; content: string; }
export interface AiSettings { provider: 'groq' | 'gemini' | 'ollama' | 'custom'; model: string; baseUrl?: string; }

export interface Check { name: string; ok: boolean; detail?: string; }
export interface ProjectInfo { id: string; dir: string; checks?: Check[]; repo?: string; }

export interface ContentUpdate { available: boolean; version?: string; notes?: string; error?: string; }

export const AcademyService = Symbol('AcademyService');
export interface AcademyService {
    catalog(): Promise<Catalog>;
    store(): Promise<Store>;
    record(a: Attempt): Promise<void>;
    saveQuiz(lesson: string, answers: number[]): Promise<void>;
    markSeen(lesson: string): Promise<void>;
    gradeCard(card: string, g: Grade4): Promise<void>;
    exportBackup(): Promise<string>;

    /** Creates the student's folder for an exercise (starter files, never overwriting work). Returns its path. */
    prepare(ex: string): Promise<string>;
    /** Restores starter files (old files moved to .academy-backup/). */
    reset(ex: string): Promise<string>;
    run(req: RunReq): Promise<RunRes>;
    /** Runs a lesson's demonstration program and returns its output. */
    runDemo(lesson: string): Promise<RunRes>;
    toolchains(refresh?: boolean): Promise<Toolchain[]>;
    root(): Promise<string>;

    ghStatus(): Promise<GhStatus>;
    ghStart(clientId: string): Promise<GhDevice>;
    ghPoll(deviceCode: string): Promise<GhStatus & { pending?: boolean; error?: string }>;
    ghLogout(): Promise<void>;
    /** Creates (if needed) a private repo for the folder, commits and pushes. */
    publish(dir: string, repo: string, message: string, isPrivate: boolean): Promise<PublishRes>;
    release(dir: string, repo: string, tag: string, notes: string): Promise<PublishRes>;

    aiSet(s: AiSettings, key?: string): Promise<void>;
    aiStatus(): Promise<{ s: AiSettings; hasKey: boolean }>;
    chat(mode: TutorMode, msgs: ChatMsg[], context: string): Promise<{ ok: boolean; text: string }>;

    /** Scaffolds the professional repo layout for a project (never overwrites). */
    projectStart(id: string, lang: string): Promise<ProjectInfo>;
    /** Automated review: structure, secret scan, the project's own test command. */
    projectCheck(id: string): Promise<ProjectInfo>;
    openFolder(dir: string): Promise<void>;

    checkContent(): Promise<ContentUpdate>;
    installContent(): Promise<ContentUpdate>;
    svlPath(p?: string): Promise<string | undefined>;
}

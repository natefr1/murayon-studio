# MURAYON Academy MK1 (engine 0.1 + course packages) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A second Theia/Electron app, MURAYON Academy, in the Studio monorepo: lesson player, local code runner for 14 languages, evidence-based progress, GitHub project publishing, AI tutor, launch update popup, plus a course package for every MK1 course.

**Architecture:** Shared bits (themes, brand, OTA updater main) move from `@murayon/core` into a new `@murayon/base` so the Academy app can load them without loading Studio's UI (Theia collects `theiaExtensions` transitively). `@murayon/academy` holds pure logic in `common` (tested), Node services in `node` (runner, toolchains, content, progress store, GitHub, AI), and React widgets in `browser`. Course content lives in `academy-content/`, validated and solution-checked by CI, bundled into the installer and also shippable as content updates.

**Tech Stack:** Theia 1.77.1, Electron 45.4.1, TypeScript 5.6 strict ESM, React (Theia shared), mocha/chai, ts-fsrs, sql.js, electron-updater.

**Spec:** `docs/superpowers/specs/2026-12-10-murayon-academy-design.md`

## Global Constraints

- Node ≥ 20 dev; Theia/Electron versions pinned exactly as Studio (1.77.1 / 45.4.1).
- ESM, relative imports with `.js` suffix, `common` stays IO-free.
- No telemetry. Network only for: update checks, content updates, GitHub calls the user starts, AI calls to the user's chosen provider.
- No fake features: unbuilt sections render a PLANNED status pill.
- Lesson concept text ≤ 200 words (validator error).
- Every published exercise has a reference solution that passes its tests in CI.
- GitHub repos private by default; commits use the user's name/email; no AI attribution.
- AI default provider Groq (OpenAI-compatible, `https://api.groq.com/openai/v1`); Gemini and Ollama selectable. Key stored in the OS keychain (Theia `KeyStoreService`).
- Release notes: short, plain feature list.

## Review Focus

1. A student program that never exits (infinite loop) → killed at the time limit, process tree included, UI shows "Timed out after N s".
2. A missing toolchain (e.g. no `rustc`) → Run/Check disabled with the install hint, never a raw ENOENT.
3. Content update that renames/removes a lesson → progress for unknown IDs is kept, not deleted; dashboard ignores it.
4. Huge output (print in a loop) → capped at 64 KB with "output truncated".
5. GitHub publish with no network / revoked token → clear error, local project untouched, retry possible.

Each is covered by a test in the owning task (2, 3, 4, 3, 6).

---

### Task 1: `@murayon/base` split

**Files:** Create `packages/murayon-base/{package.json,tsconfig.json}`, `src/browser/{theme.ts,brand.tsx,base-frontend-module.ts}`, `src/common/update-protocol.ts`, `src/electron-main/{updater.ts,update-main-module.ts}`. Modify `packages/murayon-core` (import from `@murayon/base`, drop theme registration + updater main from its own modules), root `package.json` scripts.

**Interfaces:** Produces `MURAYON_THEMES`, `Emblem`, `UPDATE_PATH`, `UpdateService`, `UpdateState`, `UpdateClient`, `UpdateSettings` from `@murayon/base`; base frontend module registers both themes.

- [ ] Move files, re-point imports, `npm run lint -w @murayon/core` and `-w @murayon/base` clean; existing 15 tests pass.
- [ ] Commit `refactor: extract @murayon/base (themes, brand, updater)`.

### Task 2: Academy `common` — content schema, validator, mastery, review, levels

**Files:** `packages/murayon-academy/src/common/{content.ts,validate.ts,mastery.ts,review.ts,levels.ts,langs.ts,run-protocol.ts,index.ts}` + specs.

**Interfaces:**
- `Course {id,title,lang,code,hours,summary,level,modules: ModuleRef[],requires?: string[]}`; `Mod {id,title,summary,lessons: string[]}`; `Lesson {id,course,module,title,minutes,difficulty,competencies,concept,demo?,walk?: Walk[],quiz?: Quiz[],exercises: Ex[],realWorld?,review?: Card[]}`; `Ex {id,kind:'guided'|'independent'|'debug'|'mastery',prompt,files:Record<string,string>,main:string,tests:TestSpec,hints:string[]}`.
- `validateCourse(c, lessons): Issue[]` — errors: concept > 200 words, missing ids, unknown lesson ref, exercise without tests or solution, hint count ≠ 0..6.
- `mastery(attempts: Attempt[]): number` (0–100) using weights indep 25 / exam 20 / project 25 / debug 15 / retention 10 / explain 5; attempts with `hint >= 5` or `solution` count as assisted (excluded).
- `schedule(card, grade, now)` via ts-fsrs.
- `levelOf(scores): 0..8`.
- `LANGS: Record<LangId, {name, exts, detect: Cmd[], install: {win,linux}}>`.

- [ ] Tests: concept 201 words → error; assisted attempt ignored; unknown lesson id in progress ignored by `courseProgress`; FSRS next due > now. Run `npm test -w @murayon/academy`. Commit.

### Task 3: Runner + toolchains (node)

**Files:** `src/node/{runner.ts,adapters.ts,toolchains.ts,proc.ts}` + `runner.spec.ts`.

**Interfaces:** `RunService.run(req: RunReq): Promise<RunRes>` where `RunReq {lang, files, main, stdin?, timeoutMs?, mode:'run'|'test'}`, `RunRes {ok, phase:'compile'|'run'|'test', stdout, stderr, exit, ms, timedOut, truncated, tests?: TestResult[]}`; `ToolchainService.scan(): Promise<Toolchain[]>`.

Test format (all languages): exercise ships a test runner file per language that prints lines `@@PASS name` / `@@FAIL name :: message`; runner parses them.

- [ ] Tests: python infinite loop timed out ≤ timeout+1 s; 1 MB print truncated to 64 KB; missing binary → `{ok:false, phase:'compile', stderr:'Toolchain not found: …'}`. Commit.

### Task 4: Progress store + content service (node)

**Files:** `src/node/{store.ts,content-service.ts}`. JSON store at `<userData>/academy/progress.json`, atomic write (tmp + rename), backup export. Content loaded from bundled `academy-content/` and downloaded packages in `<userData>/academy/content/` (newer version wins). Content update check against the releases feed `content-manifest.json`.

- [ ] Test: store survives a write of attempts for a removed lesson; reload keeps them. Commit.

### Task 5: Academy frontend shell + views

**Files:** `src/browser/{academy-frontend-module.ts,shell.tsx,nav.tsx,views/*.tsx,lesson-player.tsx,exercise.ts,update-popup.tsx,style/academy.css}`.

Views: Overview, Courses, Course (syllabus with module rings), Lesson player (concept → demo → walkthrough → quiz → exercises → real-world → review), Computer Science, Debugging Lab, Challenges, Interview Academy (PLANNED pill, wave 3), Projects, AI Tutor panel, Certifications (PLANNED), Portfolio, Career Readiness, Skill Analytics, Toolchains, Settings (AI provider/key, GitHub). Exercise opens files under `~/Documents/MURAYON Academy/<course>/<lesson>/<ex>/` in Monaco; Run/Check buttons call RunService; hint ladder UI.

Update popup: on `available` phase show modal "MURAYON Academy x.y.z" + notes, buttons Update now / Skip this version / Later; skipped version stored in `StorageService` key `academy.update.skip`.

- [ ] Lint clean; build browser bundle. Commit.

### Task 6: GitHub publishing + AI tutor (node)

**Files:** `src/node/{github.ts,ai.ts}`. Device flow (`/login/device/code`, poll `/login/oauth/access_token`), client id from setting `academy.github.clientId` (Nathan registers an OAuth App once). Create repo (`POST /user/repos`, private), push with `git -c http.extraheader=…`, tag + release. AI: `POST {base}/chat/completions` with mode system prompts; exam mode refuses.

- [ ] Test: publish with unreachable API returns `{ok:false, error}` and leaves the folder's files unchanged. Commit.

### Task 7: App package, installer, release + content CI

**Files:** `applications/academy/{package.json,electron-builder.yml,scripts/academy-main.mjs,resources/icon.*}`, `.github/workflows/{academy-release.yml,academy-content.yml}`, `scripts/content-check.mjs`, `docs/academy.md`.

- [ ] `content-check.mjs` validates every package and runs every reference solution through the same adapters; exits 1 on any failure. Commit.

### Task 8: Course packages

`academy-content/<course>/` for: foundations, python, cpp, java, javascript, typescript, rust, swift, c, lua, bash, svl, sql, html, css, cs (DSA), debugging, interview. Every course gets its full module syllabus from the curriculum doc. First authored lessons per course with exercises verified by `content-check`; later lessons arrive as content updates. SVL lessons stay unpublished until verified against the SVL 0.8.7 toolchain.

- [ ] `node scripts/content-check.mjs` green locally for every toolchain present. Commit.

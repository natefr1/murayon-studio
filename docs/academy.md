# MURAYON Academy

A second desktop app in this monorepo: a software-engineering academy with a real IDE. Design: [`superpowers/specs/2026-12-10-murayon-academy-design.md`](superpowers/specs/2026-12-10-murayon-academy-design.md).

## Layout

| Path | What |
|---|---|
| `packages/murayon-base` | Shared by Studio and Academy: MURAYON themes, brand mark, OTA updater (Electron main). Split out so the Academy loads none of Studio's UI. |
| `packages/murayon-academy` | Academy extension. `common/` pure logic (content schema, validator, mastery, FSRS review, language build plans, role rubrics) · `node/` runner, toolchain scan, progress store, content updates, projects, GitHub, AI tutor · `browser/` hub, lesson player, tutor · `electron-browser/` launch update popup. |
| `applications/academy` | The Electron app (own appId, installer, update feed). |
| `academy-content/` | Course packages: `<course>/course.json`, `<course>/lessons/*.json`, `projects/*.json`, `bundle.json` (content version). |

## Run it

```bash
npm install
npm run download:plugins     # language servers, debuggers, git (shared with Studio)
npm run build:academy
npm run start:academy
```

## How code runs

Exercises run on the machine's own toolchains (Toolchains screen shows what is installed and the exact `winget` command for what is missing). Each run copies the student's folder to a temp directory, adds the hidden tests, compiles if needed and runs with a time limit (10 s default), a 64 KB output cap and the process tree killed on timeout. Student code lives in `Documents/MURAYON Academy/`, progress in `~/.murayon-academy/progress.json` (atomic writes; unreadable files are kept as `.corrupt-*` copies, never discarded).

Hidden tests print `@@PASS name` / `@@FAIL name :: message` (any language), or are `io` cases (stdin → expected stdout), or `sql` cases (schema + expected rows, run on Node's `node:sqlite`).

## Writing content

Every lesson follows the curriculum cycle: concept (≤ 200 words, enforced) → demo → walkthrough → knowledge check → exercises (guided / independent / debug / mastery) → real world → review cards. Ids are permanent: progress keys on them.

```bash
npm run content:check                 # validate + run every solution (must pass) and starter (must fail)
npm run content:check -- --course rust
SVL_PATH=/path/to/svl npm run content:check -- --course svl --strict
```

Lessons marked `"draft": true` are never shown. SVL lessons stay draft until they pass against the pinned SVL 0.8.7 toolchain.

## Releases

Both feeds live in the public, installer-only repo **natefr1/murayon-academy-releases** (create it once, empty README is fine) and need the `RELEASES_TOKEN` secret (fine-grained token, Contents read/write on that repo), the same setup as Studio's feed.

**App update** (popup on launch: Update now / Skip this version / Later):

```bash
node scripts/bump.mjs academy 0.2.0
npm install
git commit -am "Academy 0.2.0" && git tag academy-v0.2.0 && git push --tags
```

`.github/workflows/academy-release.yml` builds Windows and Linux installers and publishes them with `latest.yml`. Release notes: a short plain list of new features.

**Content update** (new lessons without reinstalling): bump `academy-content/bundle.json` (`YYYY.MM.DD-n`), write `academy-content/NOTES.md`, then Actions → **Academy content** → Run workflow. It verifies every exercise on Linux, Windows and macOS (Swift), then uploads the gzipped bundle and `content.json` (with SHA-256) to the `content` prerelease. Installed apps offer it on next launch and verify the checksum before replacing anything.

## GitHub publishing (one-time)

GitHub → Settings → Developer settings → OAuth Apps → New OAuth App (any homepage and callback URL, e.g. `http://localhost`), tick **Enable Device Flow**, copy the Client ID into Academy → Settings → GitHub. Sign-in uses GitHub's device code page; the token is kept in the OS keychain. Repos are created private by default, commits use your GitHub noreply address, and publishing refuses folders containing likely secrets (`.env`, private keys, API tokens).

## AI tutor

Optional. Groq by default (free key), Gemini Flash or local Ollama selectable; any OpenAI-compatible endpoint works. Keys are stored in the OS keychain. Examiner mode is hard-wired off. Nothing is sent unless you ask the tutor something.

# MURAYON Academy — Design (MK1)

Status: draft for Nathan's approval · 2026-12-10
Source material: Nathan's "MURAYON Academy — Master Software Engineering Curriculum" doc, Codecademy reference screenshots, and the MURAYON Studio repo.

## 1. Intent

Nathan wants one app that takes him from his current level to job-ready software engineer in many languages, including his own language SVL. It should feel like Codecademy Pro (clear syllabus, progress rings and bars, lesson → quiz → project rhythm, a "My learning" dashboard) but with less reading, more explanation and hands-on work, much longer courses, real debugging practice, real interview practice, and projects that are good enough to put him ahead of other candidates and that land on his GitHub automatically.

Users: Nathan, and possibly his friend Matthew (MMS co-owner). It is a personal, local-first app, not a product for sale.

Success: when Nathan finishes a track, he can pass a mock hiring loop for that role, and his GitHub holds a handful of serious projects he can defend line by line.

## 2. Goals

- Desktop app **MURAYON Academy** for Windows (Linux as a by-product of the platform).
- Real IDE for every exercise: Monaco editor, terminal, debugger, language servers, Git. Reused from MURAYON Studio.
- MK1 languages: C++, Java, JavaScript, Python, Rust, Swift, Lua, C, Bash, TypeScript, SVL. SQL, HTML and CSS as supporting courses (from the curriculum doc).
- Every lesson follows the 10-step cycle from the curriculum doc (concept ≤200 words → demo → walkthrough → guided → independent → debugging → real-world → check → mastery → spaced review).
- Separate sections: Courses, Computer Science, Debugging Lab, Challenges, Interview Academy, Projects, Certifications, Portfolio, Career Readiness, Skill Analytics.
- Projects publish to the user's GitHub (private by default) after they pass the automated review.
- Progress based on evidence (independent vs assisted work, retention), not screens clicked.
- OTA updates with a popup on launch: "Update now" / "Skip this version" / "Later", like SpinTech.
- New courses and fixes ship without a new installer (content updates, §7).

## 3. Non-goals (MK1)

- No accounts, servers, payments, cloud sync, or leaderboards. Each person's progress stays on their own PC.
- No MK2/MK3 language courses yet; the course-package format must support them later without app changes.
- No in-app video.
- No hosted code-execution service.
- Not the full catalogue targets from the curriculum doc (1,500 lessons, 3,000 exercises, 2,000 problems). Those are long-term authoring targets; see §9 for what MK1 actually ships.

## 4. Anti-goals (failure even if it works)

- Teaching wrong things. Every exercise ships with a reference solution and tests that ran green in CI against the real toolchain. No unverified AI-generated content is published.
- Fake features. Same rule as Studio: anything not built shows an honest PLANNED status; no placeholder data on dashboards.
- Wall-of-text lessons. Concept text is capped (lint rule in the content pipeline).
- Calculator-tier capstones. Tier IV–VI projects must be things that could become real tools.
- Teaching SVL features that don't exist. Every SVL lesson is checked against the pinned SVL toolchain, with interpreter-only vs native-only features labelled.
- Telemetry. Nothing leaves the PC except update checks, GitHub pushes the user starts, and AI requests to the provider the user picked.

## 5. Constraints

- Windows 11 development machine, no Mac.
- Must reuse MURAYON Studio: Theia 1.77.1 + Electron 45.4.1, ESM, strict TypeScript, IO-free `common` layer with unit tests (Studio decisions D1–D4).
- Free to run: no paid services required.
- Design system: Studio's Graphite/Porcelain themes, Inter + JetBrains Mono, single accent, explicit status pills.
- Swift: core Swift runs on Windows with the official Swift toolchain; SwiftUI/iOS modules need macOS and are marked as needing a cloud Mac (GitHub Actions macOS runner) or deferred.
- Codecademy is a reference for ideas only; no copied copy, layout, or assets.

## 6. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | Separate app `applications/academy` in the Studio monorepo, sharing `@murayon/core`, with a new `@murayon/academy` package | Own installer, icon, update feed and popup; inherits every Studio IDE improvement; must stay on Studio's Theia version |
| B | An "Academy" workspace tile inside Studio | Least code, but releases tied to Studio, Matthew must install all of Studio, learning data mixed into the work tool |
| C | Lightweight Tauri + Monaco app | Small and quick to start, but no real IDE (debugger, LSP, terminal), contradicting the custom-IDE requirement |

Nathan picked A.

## 7. Architecture (decided)

```
murayon-studio/
  packages/murayon-core        (existing) theme, brand, design system, updater
  packages/murayon-academy     (new) Academy frontend + backend + common
  applications/electron        (existing) Studio
  applications/academy         (new) Academy Electron app: own appId, productName,
                                icon, electron-builder.yml, update feed
murayon-academy-content        (new repo) course packages, tests, reference solutions
murayon-academy-releases       (new public repo) installers + latest.yml only
```

### 7.1 Shell
Theia shell, Academy layout: left nav (Learning / Practice / Career groups from the curriculum doc §24), main area for Academy views, and when an exercise is open a split of lesson panel | editor | terminal/tests panel. Studio's workspace launcher is not used; Academy opens straight to Overview.

### 7.2 Course packages (content)
- One package per course (`python`, `cpp`, `svl`, `cs-dsa`, `debugging`, `interview`, …), plain files: `course.json`, `modules/<m>/<lesson>.json` using the lesson schema from the curriculum doc §22, Markdown for text, starter/solution/test folders per exercise.
- Schema and validator live in `@murayon/academy/common` (unit-tested). The content repo's CI runs every reference solution against every hidden test on Linux and Windows runners with pinned toolchains; failing content can't be published.
- Packages are released as versioned, SHA-256-checked zip bundles on the content repo's GitHub Releases. The app checks for content updates on launch and installs them without an app update. Progress keys on stable lesson IDs, so content updates never wipe progress.

### 7.3 Code execution
- Runs on the local machine through the backend: compile and run in a temp workspace per attempt, with a timeout, output cap, and a killed process tree on timeout. Network blocked for tests where the OS allows it; otherwise exercises are written not to need network.
- **Runtime adapters**, one per language, implementing `detect() / compile() / run() / test()`: Python (CPython), C/C++ (MSVC or LLVM/clang or MinGW-GCC, whichever is found), Java (JDK 21+), JavaScript/TypeScript (Node 22 + tsc), Rust (rustup/cargo), Swift (Swift for Windows), Lua (5.4), Bash (Git Bash or WSL), SQL (bundled SQLite; PostgreSQL module optional if installed), HTML/CSS (built-in browser preview), SVL (pinned SVL CLI).
- **Toolchain check** screen on first launch and in Settings: shows each language as Ready / Missing / Wrong version, with the exact install command (winget where available) and a Re-check button. Courses whose toolchain is missing show it on the course card.
- Test harness per language returns structured results (passed / failed / error, expected vs got, time, memory where measurable). Interview grading also runs larger hidden inputs to catch slow solutions.

### 7.4 Learning engine (in `common`, unit-tested)
- Mastery score per competency, from the curriculum doc's evidence weights (independent exercises 25, module exams 20, projects 25, debugging 15, retention 10, explanations 5).
- Hint ladder 0–6. Using hint 5–6 or "show solution" marks the attempt *assisted*; assisted attempts don't count toward mastery.
- Spaced review using FSRS (ts-fsrs, as in Japanese Mastery). Review items are small code-reading/predict-output/fix-the-bug cards plus "rebuild this from memory" mini-exercises.
- Placement tests let a module be skipped when transferable knowledge is shown.
- Levels 0–8 from the curriculum doc; academy level derived from competency coverage.

### 7.5 Storage
SQLite in the app's user-data folder: attempts, scores, hint usage, review schedule, project state, certificates. Exportable as JSON backup. Student code lives in normal folders under `Documents/MURAYON Academy/` so it's usable outside the app.

### 7.6 Projects and GitHub
- Project brief = spec + milestones + acceptance criteria (curriculum doc §12 format). The app scaffolds a repo folder with the professional structure (README, LICENSE, CHANGELOG, docs/, src/, tests/, CI workflow).
- Automated review per milestone: tests, linters (ruff, clippy, clang-tidy, ESLint, ShellCheck…), secret scan, plus a rubric review.
- GitHub connection by device-flow sign-in (no password typed into the app). Repos are created **private by default**; the user flips visibility. Commits are the user's own, with the user's authorship, no AI attribution. The app never pushes secrets, assessment answers, or files outside the project folder.
- Releases: when a project passes final review the app tags a version and creates a GitHub Release with notes.
- Nathan's own projects (SVL, Studio, JARED parts) can be submitted for assessment as "external projects".

### 7.7 AI tutor and interviewer
Modes from the curriculum doc §20 (Teacher, Socratic, Code reviewer, Debugging mentor, Architect, Interviewer, Examiner…). Provider-agnostic, OpenAI-compatible client; works without AI (all lessons, tests and grading are deterministic). AI answers are always given the lesson context and the student's code; in exam mode the tutor is off. Provider choice: see open question Q1.

### 7.8 Interview Academy
- Pattern-based challenge library with timed mode; graded on hidden tests, complexity (large-input timing), and edge cases.
- Debugging interviews and code-review interviews use real multi-file repos with planted defects.
- AI interviewer for system design, behavioural, and live-coding follow-ups, with a written review afterwards.
- Mock hiring loop (6 rounds, curriculum doc §14.5) producing a readiness report and remediation links into exact lessons.

### 7.9 Certifications
MURAYON-issued only, clearly labelled as not accredited. Exam format and pass marks from the curriculum doc §15. Certificate PDF with ID, date, curriculum version and competencies.

### 7.10 Updates
- App: electron-updater against public `natefr1/murayon-academy-releases` (same pattern as Studio D12). On launch, if a newer version exists, a modal shows version + short release notes with **Update now**, **Skip this version**, **Later**. Update now downloads with progress and restarts.
- Content: separate check, installs silently with a small "Course content updated" toast listing what changed.

### 7.11 Look
Studio design system. Borrowed ideas from the Codecademy screenshots: pinned course card with progress bar and current module list; syllabus with per-module ring and item types (lesson / article / quiz / project / locked); course header with counts and big Resume button. Rendered in MURAYON Graphite, not Codecademy's palette or layout.

## 8. SVL
First-class course (curriculum doc §5.11), built against a pinned SVL 0.8.7 toolchain. The app depends on the SVL extension planned in Studio roadmap MK1.1 (grammar, LSP, CLI) for highlighting and diagnostics. Lessons are tagged `interpreter`, `native`, or `both`; native-only lessons are hidden if the installed SVL lacks the native backend. Language comparison mode shows the same concept in SVL beside Python/JS/Rust/C++.

## 9. MK1 delivery order

The app engine ships complete; content ships in waves through content updates.

1. **Engine release (0.1):** app shell, toolchain check, all runtime adapters, lesson player, exercise runner + tests, hint ladder, mastery + FSRS, dashboard/My learning/syllabus views, Debugging Lab player, Challenges player, Projects + GitHub publishing, OTA popup, content updater. Ships with Foundations (MA-CS100) and the first full course.
2. **Content waves:** one complete course at a time (every module, exercises, debugging labs, graduation project), in the order of Q2.
3. **Interview Academy + AI interviewer**, then **Certifications** once enough courses exist to examine.

## 10. Left to the builder

Internal module layout of `@murayon/academy`; DB schema details; exact test-harness format per language; sandboxing technique per OS; icon set; empty/loading states; how the lesson-panel/editor split resizes; release-notes wording (short, plain, feature list only).

## 11. Open questions for Nathan

- **Q1 — AI provider.** Free options: Groq cloud free tier (what Japanese Mastery uses), Gemini Flash free tier, or a local model via Ollama (private, but needs a decent GPU). Pick one as default; the others stay selectable.
- **Q2 — First course after Foundations.** Python first (fastest path to the Track A job-ready pathway), or another one you want first.
- **Q3 — SVL toolchain.** Where does the SVL 0.8.7 compiler/interpreter live (repo or folder), so the Academy can pin and test against it?

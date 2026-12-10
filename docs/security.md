# Security model

## Today (MK1)

- **Workspace trust.** Opening a folder asks whether its authors are trusted. Untrusted folders run in restricted mode: tasks, debug configs and extensions from the folder do not execute.
- **Local only.** The Electron backend listens on loopback with a per-session security token. No telemetry, crash upload or account.
- **Updates.** OTA checks are anonymous HTTPS fetches of a version manifest, can be switched off (`murayon.updates.mode: off`), and downloads are SHA-512 verified. See updates.md.
- **Process isolation.** VS Code extensions run in a separate plugin host process; terminals and tasks are child processes. Electron renderer uses context isolation.
- **No silent writes.** MURAYON commands that create or initialize projects refuse to overwrite existing files.
- **Dependencies.** Pinned via `package-lock.json`; `npm run licenses` audits licenses; `npm audit` before each release.

## Planned

| Area | Control | Phase |
|---|---|---|
| Agents | scoped tools, per-call confirmation for write/exec/hardware, append-only audit log, secrets in OS keychain | 6 |
| Remote compute | SSH keys only (agent forwarding off), per-node allow-list, job sandbox directory, results verified by hash | 6 |
| Laboratory | hardware commands require an armed interlock with a timeout, physical e-stop guidance, a visible "LIVE HARDWARE" state that cannot be confused with simulation, rate and range limits per device profile | 7 |
| Extensions | MURAYON extension manifest declares permissions; checked at load | 2 |
| Signing | Windows Authenticode and Linux package signatures for releases | release |

# OTA updates

MURAYON Studio updates itself with `electron-updater`, running in the Electron main process (`packages/murayon-core/src/electron-main/updater.ts`).

## How it works

1. The installed app reads `resources/app-update.yml` (generated from `publish` in `electron-builder.yml`) and fetches `latest.yml` (Windows) or `latest-linux.yml` (AppImage) from the newest release of **natefr1/murayon-studio-releases**.
2. If that version is newer than the installed one, the window shows *Update x.y.z available* in the status bar and a notification.
3. The download is differential where possible (`.blockmap`), verified by SHA-512 from the manifest, then installed on restart.

The source repo stays private. The releases repo is public and holds only installers and manifests, so the app needs no token. (Embedding a token to read a private repo would expose it to anyone with the installer.)

## User settings (Settings → MURAYON)

| Setting | Values | Default |
|---|---|---|
| `murayon.updates.mode` | `notify` (check, ask before download) · `auto` (download in background, install on quit) · `off` (never contact the server) | `notify` |
| `murayon.updates.channel` | `stable` · `beta` (also offers versions like `0.3.0-beta.1`) | `stable` |

Commands: **MURAYON: Check for Updates**, **Download Update**, **Restart to Update**. Checks run 15 s after start and every 6 h while open.

Privacy: a check is an anonymous HTTPS GET of a small YAML file from GitHub. No machine ID, usage data or crash data is sent.

Not updated automatically: development builds, Linux `.deb` installs (use the package manager or the AppImage).

## One-time setup

1. Create a **public** repo `natefr1/murayon-studio-releases` (empty README is fine).
2. Create a fine-grained personal access token: Repository access = only `murayon-studio-releases`; Permissions → Contents: Read and write.
3. In `natefr1/murayon-studio` → Settings → Secrets and variables → Actions, add it as `RELEASES_TOKEN`.

## Shipping an update

```bash
npm run bump 0.2.0        # or 0.2.0-beta.1 for the beta channel
npm install               # refresh the lockfile
git commit -am "Release 0.2.0" && git push
```

Then Actions → **Release** → Run workflow (publish ✓). Windows and Linux jobs build and attach their installers and manifests to release `v0.2.0` in the feed repo. Installed copies pick it up on their next check.

The version must increase every release; the updater never downgrades.

## Code signing

Builds are currently unsigned. Windows SmartScreen will warn on first install, and the updater skips publisher verification for unsigned builds. When a code-signing certificate is available, add `CSC_LINK` / `CSC_KEY_PASSWORD` secrets and set `win.publisherName`. From then on, updates must be signed by that publisher.

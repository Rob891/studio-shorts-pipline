# Viral Story Studio

Viral Story Studio is a local-first creator dashboard for developing short-form videos. The current workflow covers project creation, person and story discovery, retention-focused scripts, local Kokoro narration, project-specific video clips, and an editable Remotion draft preview.

## Requirements

- Node.js 20 or newer
- npm
- Python 3.10–3.12 (Python 3.12 is the tested local version)
- `espeak-ng`
- FFmpeg/ffprobe (recommended for video metadata)

On macOS, install the speech dependency with:

```bash
brew install espeak-ng
brew install ffmpeg
```

## Setup

Install the web dependencies and create local configuration:

```bash
npm install
cp .env.example .env.local
```

Set `GEMINI_API_KEY` if you want live text generation. Text generation falls back to validated demo content when Gemini is unavailable. Keep the server-only Kokoro URL at its default:

```text
KOKORO_SERVICE_URL=http://127.0.0.1:8000
```

Set up the existing voice environment without deleting or recreating it:

```bash
cd voice-service
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## Local development

Start the web app and Kokoro voice service together from the repository root:

```bash
npm run dev
```

Press `Ctrl+C` to stop both services. For troubleshooting, they can still be started separately with `npm run dev:web` and `npm run dev:voice`.

Open `http://localhost:3000`. Create a project, select a person and story, generate and explicitly save a script, then choose a voice and speed in the Voice stage. Generated audio is stored in `voice-service/output/<projectId>/` and played through the Next.js proxy; the browser never connects directly to port 8000.

## Local clip storage

Once a current narration exists, the Clips stage accepts up to 20 files per upload and 50 clips per project. Each file may be at most 250 MB. Supported combinations are:

- `.mp4` with `video/mp4`
- `.mov` with `video/quicktime`
- `.webm` with `video/webm`

Physical videos and the server-side metadata index are stored outside `public/`:

```text
storage/projects/<projectId>/clips/
storage/projects/<projectId>/clips/index.json
```

Video bytes are never placed in browser localStorage. localStorage contains only validated project metadata and application URLs, while the Next.js `/api/clips/file/*` route streams physical clips with HTTP Range support for seeking.

When ffprobe is installed, uploads are inspected for duration, dimensions, aspect ratio, frame rate, and audio streams. Without ffprobe, supported files are still accepted and unknown metadata is displayed clearly. Install it on macOS with `brew install ffmpeg`.

Clips can be renamed without changing their physical filename, annotated with notes, reordered, and manually assigned to one of the saved script scenes. When a later script no longer contains an assigned scene ID, the clip remains and its assignment is marked outdated. Remove asks for confirmation, deletes the physical file, and updates the atomic server index. A missing physical file can also be removed safely from metadata.

### YouTube clip search and import

The Clips stage uses the local `yt-dlp` installation to retrieve non-personalized YouTube web search results. This usually follows youtube.com ranking more closely than the official API, but it cannot reproduce account-specific watch history, subscriptions, cookies, experiments, or recommendations. A YouTube Data API key is still used to verify a selected video's current public and embeddable status immediately before download. Create an API key in a Google Cloud project with YouTube Data API v3 enabled, restrict the key to that API, and add it to `.env.local`:

```text
YOUTUBE_API_KEY=your-server-api-key
```

Search and verification requests run only on the Next.js server, so the key is never returned to the browser. Before download, the server looks up the selected video and rejects it unless it is public and embeddable. The interface requires the user to confirm that they own the footage or have permission to download and reuse it.

Downloads use the `yt-dlp` executable installed by `voice-service/requirements.txt`. The default path is `voice-service/.venv/bin/yt-dlp`; override it only when needed:

```text
YT_DLP_PATH=/absolute/path/to/yt-dlp
```

The downloader accepts one verified video ID rather than an arbitrary URL, disables playlists, rejects videos longer than 15 minutes, and applies the same 250 MB project limit as manual uploads. Successful imports are inspected by ffprobe, moved into project-owned clip storage, and indexed with their YouTube title, creator, source URL, and reported YouTube license. Search and download availability do not grant reuse rights; the user remains responsible for permission, licensing, and attribution.

## Draft timeline and preview

After the current narration and at least one clip exist, the Edit stage can generate a deterministic 1080×1920, 30 FPS draft timeline. Matching prioritizes manual scene assignments, then visual-keyword matches in clip names or notes, then unassigned footage. Clips are reused only when needed to fill every narration scene.

Scene durations are normalized to the actual generated narration duration. Captions use proportional word timing derived from the saved narration and scene boundaries. These timestamps are estimates—not speech-to-text or forced alignment.

The browser preview uses `remotion` and `@remotion/player`. It streams videos and narration through the existing application routes; local filesystem paths are never exposed. The editor supports source trimming, clip replacement, cover/contain fitting, position and scale, source-audio muting, simple transitions, scene-layout regeneration, caption text/timing edits, split/merge controls, and four caption style presets.

Generated and manually edited drafts persist in browser project state. They remain explicitly unsaved until **Save Timeline** is selected. Script, narration, referenced-clip, and scene-assignment changes mark an existing timeline outdated without deleting it.

Check the local service with:

```bash
curl http://127.0.0.1:8000/health
curl http://127.0.0.1:8000/voices
```

## Verification

```bash
npm run verify:phase2a
npm run verify:phase3a
npm run verify:phase3b
npm run verify:phase4a
npm run verify:phase4b
npm run verify:phase5a
npm run verify:phase5b
npm run verify:phase6a
npm run lint
npx tsc --noEmit
npm run build
```

## Common issues

- **Kokoro unavailable:** start Terminal 1 and confirm `/health` returns `status: ok`.
- **`espeak-ng` errors:** install it with Homebrew and restart the service.
- **Apple Silicon/MPS errors:** retain `PYTORCH_ENABLE_MPS_FALLBACK=1` when starting Uvicorn.
- **First request is slow:** Kokoro loads its model during service startup; subsequent requests reuse it.
- **Outdated narration warning:** save the latest script, then explicitly regenerate audio. Existing audio remains playable until replacement succeeds.

### Next.js server will not start or respond

Only one Next.js development server should run for this repository. A terminal or interrupted tool session can leave an old `next-server` process listening on port 3000. That process may still own the port even though `http://localhost:3000` no longer responds. A new `npm run dev` can then report that port 3000 is in use, select port 3001, or report that another development server is already running.

Confirm which process owns the normal development port:

```bash
lsof -nP -iTCP:3000 -sTCP:LISTEN
```

First return to the terminal that originally ran `npm run dev` and press `Ctrl+C`. If that terminal is gone, use the PID printed by `lsof` (replace `<PID>` below):

```bash
kill -TERM <PID>
```

Run the `lsof` command again. Only if the confirmed stale process ignored the normal termination signal, force-stop that specific PID:

```bash
kill -KILL <PID>
```

Then start one clean server from the repository root and verify it:

```bash
npm run dev
curl --max-time 30 -I http://127.0.0.1:3000/
```

The July 21, 2026 local startup incident was caused by this exact condition: a stale Next.js 16.2.10 process continued listening on port 3000 but returned no HTTP response and ignored `SIGTERM`. Force-stopping only its confirmed process chain freed the port; a clean server then started on port 3000 in under one second and returned HTTP 200. No application code or dependency changes were required.

## Local MP4 rendering and export

Phase 5B uses the installed `remotion`, `@remotion/player`, `@remotion/renderer`, and `@remotion/cli` packages. The Player and Renderer both mount the same `TimelineComposition`; a render receives an immutable snapshot of the saved timeline, narration, referenced clips, caption style, and H.264/AAC settings. It never reads browser localStorage or regenerates content.

Completed files and the atomic render-history index live at:

```text
storage/projects/<projectId>/renders/
storage/projects/<projectId>/renders/index.json
```

These paths are ignored by Git. Output names are generated on the server and previous renders are never overwritten. The Export stage polls disk-backed jobs, displays real Remotion progress on a `0–1` scale, and supports preview and HTTP Range seeking through `/api/render/download/<renderId>?inline=1`. The normal download URL adds an attachment filename. Delete requires confirmation and removes only the chosen output and history record.

Rendering requires FFmpeg and ffprobe (`brew install ffmpeg`). The first render may download Remotion's compatible Headless Shell browser. To install it ahead of time, run:

```bash
npx remotion browser ensure
```

Each project may have only one active render; this local version globally limits work to one active render for predictable CPU and memory use. Cancellation sends Remotion's supported cancellation signal, removes partial output, and preserves every source asset. On hosts where Remotion stops output but does not settle its promise, a bounded finalizer safely marks the job cancelled after three seconds. If the development server restarts, queued or active disk records are marked failed as interrupted; completed history remains available.

Final output is 1080×1920 at 30 FPS, H.264 video, AAC audio at 48 kHz, and `yuv420p`, with a CRF 20 quality default. After encoding, ffprobe must confirm the video and audio streams, resolution, frame rate, codec, non-empty file, and duration before Download is enabled.

Local rendering is CPU-, memory-, and disk-intensive. Keep the Next.js process running until completion. This in-process job manager is intentionally for one-machine development and is not suitable for multi-instance or serverless production. If Chromium cannot launch, run the browser command above and check that the host OS supports the installed Remotion version. macOS versions older than 15 may show a Remotion compatibility warning.

No dependency audit or forced upgrade was performed. In particular, `npm audit fix --force` was intentionally not used: the installed esbuild, sharp, compositor, and browser dependencies are verified in place, avoiding unrelated breaking upgrades.

For a real short integration render against a running development server:

```bash
PHASE5B_INTEGRATION=1 npm run verify:phase5b
```

The fixture test renders and probes a two-second 1080×1920 MP4, exercises duplicate prevention and Range download, verifies persistent history and deletion, starts a longer render, cancels it through the API, checks partial-file cleanup, and removes its test project afterward.

## Phase 5B limitations

Narration, source media, and renders remain local to one machine, while canonical project state remains in the current browser. Render jobs do not survive as resumable work after a server restart. Caption timestamps remain estimated rather than forced-aligned. Disk-space detection is not exposed reliably in the browser. There is no cloud queue, serverless rendering, automatic publishing, multi-user access, or final platform upload integration.

## Phase 6A project management and local backup

The dashboard now reads every validated `viral-story-studio:project:<id>` browser record, sorts by recent activity by default, and supports search plus name, creation date, update date, storage, and workflow-progress sorting. Cards show cached thumbnails, workflow state, duration, clip and narration status, latest render, and server-scanned storage usage.

Project names are validated, trimmed, and limited to 100 characters. Renaming changes only display metadata and future output names: immutable IDs, project directories, and existing render filenames stay unchanged. Duplication supports structure-only and full-local-copy modes. Structure copies creative state and settings but intentionally leaves narration, clips, renders, and render history behind. Full copy creates independent project and narration directories, remaps project-owned IDs and URLs, copies clips and narration, preserves timeline/caption settings, excludes completed MP4s, and rolls back partial destinations on failure.

Permanent deletion requires explicit confirmation and a matching project name. Active local renders receive the real cancellation signal first. Deletion is constrained to the validated project media directory and matching Kokoro output directory; unrelated projects are never traversed.

### Thumbnails and export presets

Thumbnails are intentionally generated and cached under `storage/projects/<projectId>/thumbnails/`. Saved timelines use the same shared Remotion composition as Player and final rendering; projects without timelines receive a lightweight 360×640 JPEG placeholder. The project stores only validated thumbnail metadata. Timeline ID comparison marks old thumbnails stale, and saving a new timeline triggers one cached regeneration rather than work on every dashboard render.

Export presets affect the actual renderer:

- Draft: 540×960, 24 FPS, fast CRF 26 encoding.
- Standard: 1080×1920, 30 FPS, balanced CRF 20 encoding.
- High Quality: 1080×1920, 30 FPS, slower CRF 16 encoding.

The selected preset, resolved dimensions, FPS, quality mode, and codec settings are saved in immutable render snapshots and render history. Existing Phase 5B records migrate to Standard and remain downloadable.

### Storage reporting and cleanup

Storage Management scans only application-owned project and Kokoro output roots. It categorizes clips, narration, thumbnails, completed renders, temporary files, metadata, and other generated files. Scans happen on request and are not repeated continuously. Analyze is read-only; Clean removes only individually approved `.tmp` or `.partial` candidates. It never removes current clips, narration, timelines, thumbnails, completed renders, scripts, stories, or selections. Completed MP4 deletion remains an explicit render-history action.

### Backup format and security

Backups use `<project-name>-backup-v1.zip` with a `manifest.json` whose format is `viral-story-studio-project`, version `1`. By default the archive contains validated project metadata, narration, clips, timeline/captions, thumbnail, export settings, and render metadata but excludes completed MP4 bytes. Users may explicitly include completed renders.

Archives contain relative `assets/clips`, `assets/narration`, `assets/thumbnails`, and `assets/renders` entries only. They never include absolute paths, `.env` files, keys, Node modules, browser caches, Chromium, or another project. Import validates ZIP size (1 GB compressed), entry count (1,000), uncompressed total (3 GB), path length, top-level layout, manifest format/version, listed file sizes, and rejects absolute paths, traversal, backslashes, symlinks, unexpected entries, missing assets, and future versions. Imports always receive a new project ID and an `Imported` display-name suffix. All project, narration, clip, timeline, thumbnail, and render references are remapped before assets move into new directories. Failures remove the isolated import workspace and partially created project paths.

Browser localStorage is authoritative for creative project metadata. Server clip indexes own uploaded-file metadata, render indexes own physical render history, and thumbnail indexes own thumbnail files. Storage scans are derived observations. ZIP files are temporary transport artifacts and are removed after download or import. No server-side project database is introduced.

The ZIP implementation uses `archiver` and `unzipper`, both configured as Next.js server-external packages. Large assets are streamed into archives and from validated archive entries into destination files. Multipart request parsing may still be constrained by local Node memory for very large imports, so free disk and memory should be checked before importing near the configured maximum.

If an import fails, confirm that the ZIP is a Viral Story Studio v1 backup, has not been modified, and fits the limits, then retry. Failed import sessions are removed from `storage/temp`; the original project is unaffected.

Publishing is deliberately absent from Phase 6A. There is no authentication, OAuth, YouTube/TikTok/Instagram upload, cloud storage, cloud rendering, or multi-user state.

Run the local filesystem integration fixture against a development server with:

```bash
PHASE6A_INTEGRATION=1 npm run verify:phase6a
```

The fixture uses isolated IDs and removes its originals, duplicates, imports, clips, narration, thumbnails, backups, and temporary files afterward.
# Phase 6B: local YouTube publishing

Viral Story Studio can manually upload an existing completed MP4 to one connected YouTube channel. Local rendering still works without a connection, and rendering never triggers an upload automatically.

## Google Cloud setup

1. In Google Cloud Console, enable **YouTube Data API v3**.
2. Configure the OAuth consent screen. For a personal development project, keep it in external testing mode and add your Google account under **Test users**.
3. Create an OAuth client with application type **Web application**.
4. Add the authorized JavaScript origin `http://localhost:3000`.
5. Add the exact authorized redirect URI `http://localhost:3000/api/youtube/oauth/callback`.
6. Copy `.env.example` to `.env.local` and set:

```bash
GOOGLE_CLIENT_ID=your-web-client-id
GOOGLE_CLIENT_SECRET=your-web-client-secret
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:3000/api/youtube/oauth/callback
YOUTUBE_TOKEN_ENCRYPTION_KEY=your-32-byte-base64-or-64-character-hex-key
```

Generate a suitable encryption key with `openssl rand -base64 32`. Never commit `.env.local`.

## OAuth and local source of truth

The server requests only `youtube.upload` and `youtube.readonly`. OAuth uses a one-time, ten-minute state value tied to an HttpOnly SameSite cookie. The refresh token is encrypted with AES-256-GCM under `storage/youtube/connection.json`; access tokens are refreshed automatically and retained only in server memory. Channel identity is cached beside the encrypted connection. Disconnecting deletes the local connection token and does not delete any YouTube videos.

Completed render files and render ownership remain authoritative in `storage/projects/<projectId>/renders/`. Publishing history and immutable upload snapshots are stored in `storage/projects/<projectId>/youtube/index.json`. Neither location is included in Git. Phase 6A backups do not include OAuth credentials or YouTube publishing history.

## Resumable uploads

The Publish stage accepts only a completed render found in the server render index. The server creates a YouTube Data API v3 resumable session, streams the MP4 from disk, and records real uploaded bytes. Privacy defaults to **private**, made-for-kids defaults to **no**, and a confirmation is required. A scheduled publish time is accepted only for private videos and must be in the future.

Cancellation aborts the active local upload request when practical but never removes the source MP4. Recoverable failures can be retried manually. After a server restart, unfinished jobs are marked interrupted and retryable; they are never resumed automatically because that could create a duplicate remote upload. Only one active upload per local render is allowed.

Once YouTube returns a video ID, the app checks processing status and exposes an **Open on YouTube** link. Cached project JPEG thumbnails can be uploaded after video creation. Thumbnail validation enforces the local project-owned file, minimum dimensions, and YouTube's 2 MB limit. A thumbnail failure is shown separately and does not turn a successful video upload into a failed upload.

YouTube API quota applies; video insertion is relatively expensive, and quota errors must wait for quota recovery. OAuth apps in testing mode require an allowed test user. Revoked credentials require reconnecting. This local in-process uploader is designed for one developer machine, not multi-instance or serverless deployment. It does not remotely delete videos, manage playlists, publish automatically, or guarantee that cancelling after bytes reach Google removes an unfinished server-side session.

Use Settings → YouTube connection to connect or disconnect. Use the Publish section after Export to select a render, enter metadata, review the destination, and upload. Removing a publish-history entry only removes local metadata; it never deletes the YouTube video.

# Local Kokoro voice service

This FastAPI service turns saved narration text into 24 kHz WAV files for Viral Story Studio. It is intended for local development and accepts only the server-defined voice allowlist.

## Requirements and installation

Supported Python versions are 3.10–3.12; Python 3.12 is tested. Install `espeak-ng` before starting Kokoro:

```bash
brew install espeak-ng
```

Activate the existing environment and install only missing dependencies:

```bash
cd voice-service
source .venv/bin/activate
pip install -r requirements.txt
```

Do not delete the working `.venv` or upgrade Kokoro unless required.

## Start the services

From the repository root, start the web app and voice service together:

```bash
npm run dev
```

For voice-only troubleshooting, run:

```bash
npm run dev:voice
```

Both commands set the recommended MPS fallback variable on Apple Silicon.

## Health and endpoints

```bash
curl http://127.0.0.1:8000/health
curl http://127.0.0.1:8000/voices
```

The service provides `GET /health`, `GET /voices`, `POST /generate-voice`, `GET /audio/{project_id}/{filename}`, and `DELETE /audio/{project_id}/{filename}`. The web browser uses the Next.js `/api/voice/*` proxy instead of calling these endpoints directly.

Supported voices: Heart, Bella, Nicole, Adam, Michael, Emma, and George (`af_heart`, `af_bella`, `af_nicole`, `am_adam`, `am_michael`, `bf_emma`, and `bm_george`). Speed is restricted to 0.75–1.5.

## Generation and files

Generate narration through the application after explicitly saving a script. Unique WAV files are written to:

```text
voice-service/output/<projectId>/narration-<unique-id>.wav
```

Generated WAV files are ignored by Git. `test_voice.py` remains available as a direct Kokoro smoke test:

```bash
PYTORCH_ENABLE_MPS_FALLBACK=1 .venv/bin/python test_voice.py
```

## Common errors and limitations

- If startup reports a missing package, reactivate `.venv` and run `pip install -r requirements.txt`.
- If phonemization fails, verify that `espeak-ng` is installed.
- If MPS reports an unsupported operation, start the server with `PYTORCH_ENABLE_MPS_FALLBACK=1`.
- The first startup loads Kokoro pipelines and can take longer than later requests.
- Phase 4A is local-only: there is no authentication, cloud storage, cleanup job, clip workflow, rendering, or deployment hardening.

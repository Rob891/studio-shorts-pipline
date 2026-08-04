from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse

from .kokoro_service import KokoroServiceError, KokoroVoiceService
from .schemas import DeleteAudioResponse, Filename, GenerateVoiceRequest, GenerateVoiceResponse, ProjectId, VoiceMetadata, VoicesResponse
from .settings import SAMPLE_RATE, VOICES


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        app.state.kokoro = await run_in_threadpool(KokoroVoiceService)
        app.state.startup_error = None
    except Exception:
        app.state.kokoro = None
        app.state.startup_error = "Kokoro failed to load."
    yield


app = FastAPI(title="Viral Story Studio Kokoro Service", version="1.0.0", lifespan=lifespan)


@app.exception_handler(RequestValidationError)
async def validation_error_handler(_request: Request, _error: RequestValidationError):
    return JSONResponse(status_code=422, content={"error": "The request contains invalid voice-generation data."})


@app.exception_handler(Exception)
async def unexpected_error_handler(_request: Request, _error: Exception):
    return JSONResponse(status_code=500, content={"error": "The local voice service encountered an unexpected error."})


def service(request: Request) -> KokoroVoiceService:
    instance = request.app.state.kokoro
    if instance is None:
        raise HTTPException(status_code=503, detail="Kokoro is not ready.")
    return instance


@app.get("/health")
async def health(request: Request):
    if request.app.state.kokoro is None:
        raise HTTPException(status_code=503, detail="Kokoro is not ready.")
    return {"status": "ok", "provider": "kokoro", "sampleRate": SAMPLE_RATE}


@app.get("/voices", response_model=VoicesResponse)
async def voices(request: Request):
    service(request)
    public_voices = [{key: value for key, value in voice.items() if key != "lang_code"} for voice in VOICES.values()]
    return VoicesResponse(voices=[VoiceMetadata.model_validate(voice) for voice in public_voices])


@app.post("/generate-voice", response_model=GenerateVoiceResponse)
async def generate_voice(payload: GenerateVoiceRequest, request: Request):
    if payload.voice not in VOICES:
        raise HTTPException(status_code=422, detail="The selected voice is not supported.")
    try:
        return await run_in_threadpool(service(request).generate, payload)
    except KokoroServiceError as error:
        raise HTTPException(status_code=500, detail=str(error)) from None


@app.get("/audio/{project_id}/{filename}")
async def audio(project_id: ProjectId, filename: Filename, request: Request):
    path = service(request).resolve_audio_path(project_id, filename)
    if not path.is_file() or path.suffix.lower() != ".wav":
        raise HTTPException(status_code=404, detail="Audio file not found.")
    return FileResponse(path, media_type="audio/wav", filename=filename, headers={"Accept-Ranges": "bytes", "Cache-Control": "no-store"})


@app.delete("/audio/{project_id}/{filename}", response_model=DeleteAudioResponse)
async def delete_audio(project_id: ProjectId, filename: Filename, request: Request):
    path = service(request).resolve_audio_path(project_id, filename)
    if not path.exists():
        return DeleteAudioResponse(deleted=False, missing=True)
    if not path.is_file() or path.suffix.lower() != ".wav":
        raise HTTPException(status_code=400, detail="Invalid audio file.")
    path.unlink()
    return DeleteAudioResponse(deleted=True, missing=False)

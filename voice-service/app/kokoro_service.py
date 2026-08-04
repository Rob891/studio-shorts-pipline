from datetime import datetime, timezone
from pathlib import Path
from threading import Lock
from uuid import uuid4

import numpy as np
import soundfile as sf
from kokoro import KPipeline

from .schemas import GenerateVoiceRequest, GenerateVoiceResponse
from .settings import OUTPUT_DIRECTORY, SAMPLE_RATE, VOICES


class KokoroServiceError(RuntimeError):
    pass


class KokoroVoiceService:
    def __init__(self) -> None:
        self._pipelines = {
            "a": KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M"),
            "b": KPipeline(lang_code="b", repo_id="hexgrad/Kokoro-82M"),
        }
        self._generation_lock = Lock()

    @staticmethod
    def _safe_project_directory(project_id: str) -> Path:
        directory = (OUTPUT_DIRECTORY / project_id).resolve()
        if not directory.is_relative_to(OUTPUT_DIRECTORY):
            raise KokoroServiceError("Invalid project output directory.")
        directory.mkdir(parents=True, exist_ok=True)
        return directory

    @staticmethod
    def resolve_audio_path(project_id: str, filename: str) -> Path:
        path = (OUTPUT_DIRECTORY / project_id / filename).resolve()
        if not path.is_relative_to(OUTPUT_DIRECTORY):
            raise KokoroServiceError("Invalid audio path.")
        return path

    def generate(self, request: GenerateVoiceRequest) -> GenerateVoiceResponse:
        voice = VOICES.get(request.voice)
        if voice is None:
            raise KokoroServiceError("The selected voice is not supported.")

        filename = f"narration-{uuid4().hex[:12]}.wav"
        output_path = self._safe_project_directory(request.project_id) / filename
        pipeline = self._pipelines[voice["lang_code"]]

        try:
            with self._generation_lock:
                chunks = [audio for _, _, audio in pipeline(request.text, voice=request.voice, speed=request.speed, split_pattern=r"\n+")]
            if not chunks:
                raise KokoroServiceError("Kokoro did not generate audio.")
            combined = chunks[0] if len(chunks) == 1 else np.concatenate(chunks)
            sf.write(output_path, combined, SAMPLE_RATE, format="WAV")
        except KokoroServiceError:
            raise
        except Exception as error:
            if output_path.exists():
                output_path.unlink(missing_ok=True)
            raise KokoroServiceError("Kokoro could not generate the narration.") from error

        return GenerateVoiceResponse(
            filename=filename,
            audioPath=f"/audio/{request.project_id}/{filename}",
            durationSeconds=round(float(len(combined)) / SAMPLE_RATE, 3),
            sampleRate=SAMPLE_RATE,
            voice=request.voice,
            speed=request.speed,
            projectId=request.project_id,
            generatedAt=datetime.now(timezone.utc),
        )

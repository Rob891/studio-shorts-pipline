from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints


ProjectId = Annotated[str, StringConstraints(pattern=r"^[A-Za-z0-9_-]+$", min_length=1, max_length=80)]
Filename = Annotated[str, StringConstraints(pattern=r"^narration-[a-f0-9]{12}\.wav$")]


class VoiceMetadata(BaseModel):
    id: str
    name: str
    language: str
    accent: str
    gender_presentation: str = Field(alias="genderPresentation")
    description: str
    model_config = ConfigDict(populate_by_name=True)


class VoicesResponse(BaseModel):
    voices: list[VoiceMetadata]


class GenerateVoiceRequest(BaseModel):
    text: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)]
    voice: str
    speed: float = Field(ge=0.75, le=1.5)
    project_id: ProjectId = Field(alias="projectId")
    model_config = ConfigDict(populate_by_name=True)


class GenerateVoiceResponse(BaseModel):
    filename: Filename
    audio_path: str = Field(alias="audioPath")
    duration_seconds: float = Field(alias="durationSeconds")
    sample_rate: int = Field(alias="sampleRate")
    voice: str
    speed: float
    project_id: ProjectId = Field(alias="projectId")
    generated_at: datetime = Field(alias="generatedAt")
    model_config = ConfigDict(populate_by_name=True)


class DeleteAudioResponse(BaseModel):
    deleted: bool
    missing: bool

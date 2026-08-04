from pathlib import Path

import soundfile as sf
from kokoro import KPipeline


OUTPUT_DIRECTORY = Path("output")
OUTPUT_DIRECTORY.mkdir(exist_ok=True)

pipeline = KPipeline(lang_code="a")

text = """
Here is the story that changed everything.

Before becoming famous, nobody believed this person would succeed.
But one decision completely changed the direction of their life.
"""

generator = pipeline(
    text,
    voice="af_heart",
    speed=1.0,
    split_pattern=r"\n+",
)

audio_parts = []

for _, _, audio in generator:
    audio_parts.append(audio)

if not audio_parts:
    raise RuntimeError("Kokoro did not generate any audio.")

output_path = OUTPUT_DIRECTORY / "test-voice.wav"

if len(audio_parts) == 1:
    combined_audio = audio_parts[0]
else:
    import numpy as np

    combined_audio = np.concatenate(audio_parts)

sf.write(output_path, combined_audio, 24000)

print(f"Voice generated successfully: {output_path.resolve()}")

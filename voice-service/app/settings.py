from pathlib import Path


SAMPLE_RATE = 24_000
SERVICE_ROOT = Path(__file__).resolve().parent.parent
OUTPUT_DIRECTORY = (SERVICE_ROOT / "output").resolve()
OUTPUT_DIRECTORY.mkdir(parents=True, exist_ok=True)

VOICES = {
    "af_heart": {
        "id": "af_heart",
        "name": "Heart",
        "language": "English",
        "accent": "American",
        "genderPresentation": "Feminine",
        "description": "Warm, expressive, and well suited to engaging stories.",
        "lang_code": "a",
    },
    "af_bella": {
        "id": "af_bella",
        "name": "Bella",
        "language": "English",
        "accent": "American",
        "genderPresentation": "Feminine",
        "description": "Clear and energetic with a polished delivery.",
        "lang_code": "a",
    },
    "af_nicole": {
        "id": "af_nicole",
        "name": "Nicole",
        "language": "English",
        "accent": "American",
        "genderPresentation": "Feminine",
        "description": "Calm and measured for factual or reflective stories.",
        "lang_code": "a",
    },
    "am_adam": {
        "id": "am_adam",
        "name": "Adam",
        "language": "English",
        "accent": "American",
        "genderPresentation": "Masculine",
        "description": "Confident and direct with an energetic cadence.",
        "lang_code": "a",
    },
    "am_michael": {
        "id": "am_michael",
        "name": "Michael",
        "language": "English",
        "accent": "American",
        "genderPresentation": "Masculine",
        "description": "Deep and grounded for dramatic narration.",
        "lang_code": "a",
    },
    "bf_emma": {
        "id": "bf_emma",
        "name": "Emma",
        "language": "English",
        "accent": "British",
        "genderPresentation": "Feminine",
        "description": "Warm British delivery with a conversational feel.",
        "lang_code": "b",
    },
    "bm_george": {
        "id": "bm_george",
        "name": "George",
        "language": "English",
        "accent": "British",
        "genderPresentation": "Masculine",
        "description": "Clear British delivery with an authoritative tone.",
        "lang_code": "b",
    },
}

"""Writes the words of Czech recordings with their times, as JSON, to standard output.

    python transcribe.py a.wav b.wav
    [{"file": "a.wav", "words": [{"text": "Ahoj", "start": 0.0, "end": 0.4}]}, ...]

Run by `pnpm vo:prepare`. Whisper runs on this computer; the network is used once, to fetch the
model. It is not told the script: what it hears is also a check of the voice.
"""

import json
import os
import sys
from pathlib import Path

from faster_whisper import WhisperModel

MODEL = "Systran/faster-whisper-large-v3"
REVISION = "edaa852ec7e145841d8ffdb056a99866b5f0a478"
MODELS = Path(
    os.environ.get("MOVEINLY_VO_MODELS", Path.home() / ".moveinly-vo" / "models")
)


def words_of(model: WhisperModel, file: str) -> list[dict]:
    segments, _ = model.transcribe(
        file,
        language="cs",
        word_timestamps=True,
        # The same recording gives the same words every time.
        temperature=0.0,
        beam_size=5,
        condition_on_previous_text=False,
    )
    return [
        {"text": word.word.strip(), "start": float(word.start), "end": float(word.end)}
        for segment in segments
        for word in segment.words or []
    ]


def main() -> None:
    model = WhisperModel(
        MODEL,
        device="cpu",
        compute_type="int8",
        download_root=str(MODELS),
        revision=REVISION,
    )
    heard = [{"file": file, "words": words_of(model, file)} for file in sys.argv[1:]]
    json.dump(heard, sys.stdout, ensure_ascii=False)


if __name__ == "__main__":
    main()

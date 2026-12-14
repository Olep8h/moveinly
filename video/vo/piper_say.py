"""Says Czech phrases with a Piper voice; the jobs come as JSON on standard input.

    [{"voice": "cs_CZ-jirka-medium", "seed": 1, "length_scale": 1.0, "noise_scale": 0.5,
      "noise_w": 0.333, "between_sentences": 0.4, "between_lines": 0.9,
      "lines": ["Ahoj. Jak se máš?"], "out": "/tmp/sample.wav"}]

Run by `pnpm vo:samples` in Piper's own environment (README.md, "Samples of a synthetic voice").
Nothing is sent anywhere. Every sentence is made on its own, so the pauses are ours.
"""

import json
import os
import sys
import wave
from pathlib import Path

import numpy as np
import onnxruntime
from piper_tts import PiperVoice, SynthesisConfig

VOICES = Path(
    os.environ.get(
        "MOVEINLY_PIPER_VOICES", Path.home() / ".moveinly-vo" / "piper-voices"
    )
)
# Below this share of the loudest sample a sentence's end counts as silence.
QUIET = 0.01


def trimmed(sound: np.ndarray) -> np.ndarray:
    """Without the silence at the ends: the model leaves a different amount every time."""
    loud = np.flatnonzero(np.abs(sound) > QUIET * np.abs(sound).max())
    return sound[loud[0] : loud[-1] + 1]


def say(job: dict) -> None:
    # The voice draws its noise from the runtime's generator: seeded before the model is loaded,
    # the same job gives the same sound.
    onnxruntime.set_seed(job["seed"])
    voice = PiperVoice.load(VOICES / f"{job['voice']}.onnx")
    settings = SynthesisConfig(
        length_scale=job["length_scale"],
        noise_scale=job["noise_scale"],
        noise_w_scale=job["noise_w"],
    )
    rate = voice.config.sample_rate
    parts: list[np.ndarray] = []
    for line in job["lines"]:
        if parts:
            parts.append(np.zeros(int(rate * job["between_lines"]), np.float32))
        for index, sentence in enumerate(voice.synthesize(line, syn_config=settings)):
            if index:
                parts.append(np.zeros(int(rate * job["between_sentences"]), np.float32))
            parts.append(trimmed(sentence.audio_float_array))
    sound = np.clip(np.concatenate(parts), -1, 1)
    with wave.open(job["out"], "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(rate)
        out.writeframes((sound * 32767).astype("<i2").tobytes())


for each in json.load(sys.stdin):
    say(each)

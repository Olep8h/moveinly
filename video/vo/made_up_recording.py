"""Joins recordings of single lines into one that sounds like a phone's, to try `pnpm video:vo` with.

    python made_up_recording.py out.m4a 01.wav 02-wrong.wav 02.wav ...

A room's noise with a mains hum, a weak echo, a pause of 0.8 to 1.6 s between the lines, a second of
silence at the ends, a low level, AAC as the phone makes it. The same files give the same recording.
"""

import sys

import av
import numpy as np
from clean import RATE, read

NOISE_DB = -52
VOICE_DB = -27


def louder(sound: np.ndarray, db: float) -> np.ndarray:
    return sound * 10 ** (db / 20) / np.sqrt(np.mean(sound**2))


def noise_of(samples: int, chance: np.random.Generator) -> np.ndarray:
    """Deeper tones stronger, as from a street behind a window, and 50 Hz from the mains."""
    spectrum = np.fft.rfft(chance.normal(size=samples))
    heights = np.fft.rfftfreq(samples, 1 / RATE)
    pink = np.fft.irfft(spectrum / np.sqrt(np.maximum(heights, 40)), samples)
    hum = np.sin(2 * np.pi * 50 * np.arange(samples) / RATE)
    return louder(louder(pink, 0) + 0.3 * hum, NOISE_DB)


def main(target: str, lines: list[str]) -> None:
    chance = np.random.default_rng(14)
    parts = [np.zeros(RATE)]
    for line in lines:
        parts += [read(line), np.zeros(int(RATE * chance.uniform(0.8, 1.6)))]
    voice = louder(np.concatenate([*parts[:-1], np.zeros(RATE)]), VOICE_DB)
    for seconds, share in ((0.011, 0.2), (0.023, 0.12), (0.041, 0.06)):
        late = int(seconds * RATE)
        voice[late:] += share * voice[:-late]
    sound = (voice + noise_of(len(voice), chance)).astype(np.float32)
    with av.open(target, "w") as out:
        stream = out.add_stream("aac", rate=RATE, layout="mono", bit_rate=128_000)
        for at in range(0, len(sound), 1024):
            frame = av.AudioFrame.from_ndarray(
                sound[None, at : at + 1024], format="fltp", layout="mono"
            )
            frame.sample_rate = RATE
            frame.pts = at
            out.mux(stream.encode(frame))
        out.mux(stream.encode(None))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2:])

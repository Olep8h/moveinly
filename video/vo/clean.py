"""Reads a phone's recording (m4a, wav, whatever FFmpeg opens) and writes it without the room's noise.

    python clean.py recording.m4a clean.wav
    {"seconds": 41.2, "noiseDb": -52.1, "voiceDb": -24.0, "quietDb": -66.3, "clipped": 0}

Run by `pnpm video:vo` in the environment of `transcribe.py`: PyAV brings an FFmpeg with every
filter and decoder, the one that comes with Remotion has no `afftdn` and no Apple Lossless.
"""

import json
import sys
import wave

import av
import numpy as np
from av.filter import Graph

RATE = 48000
FRAME = RATE // 20
# How much of the noise is taken away. More than this starts to eat the voice.
REDUCTION_DB = 14
# `afftdn` takes a floor per band of its own measure: this much over the level of the noise it takes
# the whole reduction (tried on made-up room noise; the voice loses 0.2 to 0.4 dB).
FLOOR_ABOVE_NOISE_DB = 10


def levels(sound: np.ndarray) -> np.ndarray:
    """The level of every 50 ms, in decibels."""
    frames = sound[: len(sound) // FRAME * FRAME].reshape(-1, FRAME)
    return 20 * np.log10(np.maximum(1e-6, np.sqrt(np.mean(frames**2, axis=1))))


def read(file: str) -> np.ndarray:
    """One channel at 48 kHz: a phone has one voice in both."""
    with av.open(file) as source:
        if not source.streams.audio:
            raise SystemExit(f"{file} has no sound in it")
        resampler = av.AudioResampler(format="fltp", layout="stereo", rate=RATE)
        parts = [
            part.to_ndarray()
            for frame in source.decode(audio=0)
            for part in resampler.resample(frame)
        ]
        parts += [part.to_ndarray() for part in resampler.resample(None)]
    return np.concatenate(parts, axis=1).mean(axis=0).astype(np.float32)


def filtered(sound: np.ndarray, filters: list[tuple[str, str]]) -> np.ndarray:
    graph = Graph()
    steps = [graph.add_abuffer(sample_rate=RATE, format="fltp", layout="mono")]
    steps += [graph.add(name, settings) for name, settings in filters]
    steps += [graph.add("aformat", "sample_fmts=fltp:channel_layouts=mono")]
    steps += [graph.add("abuffersink")]
    graph.link_nodes(*steps).configure()
    out: list[np.ndarray] = []

    def drain() -> None:
        while True:
            try:
                out.append(graph.pull().to_ndarray()[0])
            except (av.BlockingIOError, av.EOFError):
                return

    for at in range(0, len(sound), RATE):
        frame = av.AudioFrame.from_ndarray(
            sound[None, at : at + RATE], format="fltp", layout="mono"
        )
        frame.sample_rate = RATE
        frame.pts = at
        graph.push(frame)
        drain()
    graph.push(None)
    drain()
    return np.concatenate(out)


def main(source: str, target: str) -> None:
    sound = read(source)
    before = levels(sound)
    # The quietest twentieth is the room: the recording has a second of silence at each end.
    noise = float(np.percentile(before, 5))
    floor = min(-20.0, max(-80.0, noise + FLOOR_ABOVE_NOISE_DB))
    clean = filtered(
        sound,
        [
            # Under any voice: traffic, steps, the hand on the phone.
            ("highpass", "f=70"),
            ("afftdn", f"nr={REDUCTION_DB}:nf={floor:.1f}"),
        ],
    )
    with wave.open(target, "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(RATE)
        out.writeframes((np.clip(clean, -1, 1) * 32767).astype("<i2").tobytes())
    full = np.abs(sound) > 0.999
    json.dump(
        {
            "seconds": len(clean) / RATE,
            "noiseDb": noise,
            "voiceDb": float(np.percentile(before, 90)),
            "quietDb": float(np.percentile(levels(clean), 5)),
            # Two samples in a row at full scale: a cut-off wave, not one peak.
            "clipped": int(np.sum(full[1:] & full[:-1])),
        },
        sys.stdout,
    )


if __name__ == "__main__":
    main(*sys.argv[1:3])

"""Measures recordings of a voice, as JSON on standard output: what can be said without hearing it.

    python measure.py a.wav b.wav

Run by `pnpm vo:samples` in the environment of `transcribe.py`. Pitch is found by autocorrelation, 40 ms at a
time; none of this says whether a voice sounds like a person.
"""

import json
import sys

import av
import numpy as np

RATE = 16000
STEP = 160
FRAME = 640
QUIET_DB = -45.0
LOWEST, HIGHEST = 60, 400


def sound_of(file: str) -> np.ndarray:
    with av.open(file) as source:
        # Stereo, and one side of it: mixing both down would make the same voice 3 dB louder.
        resampler = av.AudioResampler(format="fltp", layout="stereo", rate=RATE)
        frames = [
            part.to_ndarray()[0]
            for frame in source.decode(audio=0)
            for part in resampler.resample(frame)
        ]
        frames += [part.to_ndarray()[0] for part in resampler.resample(None)]
    return np.concatenate(frames)


def decibels(sound: np.ndarray) -> float:
    return float(20 * np.log10(max(1e-6, np.sqrt(np.mean(sound**2)))))


def pitch(frame: np.ndarray) -> float | None:
    """The voice's frequency in a frame, or None when it has none (a consonant, a breath)."""
    frame = (frame - frame.mean()) * np.hanning(len(frame))
    spectrum = np.fft.rfft(frame, 2 * len(frame))
    same = np.fft.irfft(np.abs(spectrum) ** 2)[: len(frame)]
    window = np.hanning(len(frame))
    weight = np.fft.irfft(np.abs(np.fft.rfft(window, 2 * len(frame))) ** 2)[: len(frame)]
    shortest, longest = RATE // HIGHEST, RATE // LOWEST
    strength = (same / same[0]) / (weight / weight[0])
    strongest = strength[shortest:longest].max()
    if strongest < 0.6:
        return None
    # Twice and three times the period repeat as well: the first peak nearly as strong is the voice.
    for lag in range(shortest, longest):
        here = strength[lag]
        if here > 0.85 * strongest and here >= strength[lag - 1] and here >= strength[lag + 1]:
            return RATE / lag
    return None


def measured(file: str) -> dict:
    sound = sound_of(file)
    starts = range(0, len(sound) - FRAME, STEP)
    loud = [i for i in starts if decibels(sound[i : i + FRAME]) > QUIET_DB]
    heights = np.array([p for i in loud if (p := pitch(sound[i : i + FRAME]))])
    semitones = 12 * np.log2(heights / np.median(heights))
    low, high = np.percentile(semitones, [10, 90])
    edge = RATE // 100
    return {
        "file": file,
        "seconds": len(sound) / RATE,
        "spokenSeconds": len(loud) * STEP / RATE,
        "pitchHz": float(np.median(heights)),
        "pitchRangeSemitones": float(high - low),
        # Two samples in a row at full scale: a cut-off wave, not one peak.
        "clipped": int(np.sum((np.abs(sound[1:]) > 0.999) & (np.abs(sound[:-1]) > 0.999))),
        "firstDb": decibels(sound[:edge]),
        "lastDb": decibels(sound[-edge:]),
    }


json.dump([measured(file) for file in sys.argv[1:]], sys.stdout)

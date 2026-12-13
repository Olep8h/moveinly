// Reading ffmpeg's measurements: where a recording's speech begins and ends, and how loud it is.

/** What the films aim at: about the loudness phones' feeds play at, with room for AAC's overshoot. */
export const TARGET = { lufs: -16, truePeakDb: -2, range: 11 } as const
/** What a finished film may not pass. */
export const PEAK_LIMIT_DB = -1

/** Quiet kept before and after the speech, seconds. */
const KEEP = 0.04

/** A stretch of time in a recording, seconds. */
export interface Stretch {
  start: number
  end: number
}

/** The silences in a recording, from `silencedetect`'s log; one it ends in may have no end there. */
export function silencesIn(log: string, seconds: number): Stretch[] {
  const times = (edge: string) =>
    [...log.matchAll(new RegExp(`silence_${edge}: (-?[\\d.]+)`, 'g'))].map(
      (found) => Number(found[1]),
    )
  const ends = times('end')
  return times('start').map((start, index) => ({
    start: Math.max(0, start),
    end: ends[index] ?? seconds,
  }))
}

/** The speech in a recording: all of it but the silence at either end. */
export function speechIn(silences: Stretch[], seconds: number): Stretch {
  const atStart = silences.find((silence) => silence.start <= 0.01)
  const atEnd = silences.find((silence) => silence.end >= seconds - 0.01)
  if (atStart && atStart === atEnd) throw new Error('The recording is silent')
  return {
    start: Math.max(0, (atStart?.end ?? 0) - KEEP),
    end: Math.min(seconds, (atEnd?.start ?? seconds) + KEEP),
  }
}

export interface Loudness {
  lufs: number
  truePeakDb: number
  range: number
  threshold: number
  offset: number
  /** How `loudnorm` got there: one gain for all ("linear"), or a gain that follows the voice. */
  normalization: string
}

/** `loudnorm`'s report (`print_format=json`), the last JSON object in the log. */
export function loudnessIn(log: string, side: 'input' | 'output'): Loudness {
  const json = /\{[^{}]*"input_i"[^{}]*\}/.exec(log)
  if (!json) throw new Error('No loudness in the report')
  const report = JSON.parse(json[0]) as Record<string, string>
  const loudness = {
    lufs: Number(report[`${side}_i`]),
    truePeakDb: Number(report[`${side}_tp`]),
    range: Number(report[`${side}_lra`]),
    threshold: Number(report[`${side}_thresh`]),
    offset: Number(report.target_offset),
    normalization: report.normalization_type,
  }
  if (!Number.isFinite(loudness.lufs))
    throw new Error('The recording is silent')
  return loudness
}

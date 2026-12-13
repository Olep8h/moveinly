// Reading ffmpeg's measurements: where a recording's speech begins and ends, and how loud it is.

/** What the films aim at: about the loudness phones' feeds play at, with room for AAC's overshoot. */
export const TARGET = { lufs: -16, truePeakDb: -2, range: 11 } as const
/** What a finished film may not pass. */
export const PEAK_LIMIT_DB = -1

/** Quiet kept before and after the speech, seconds. */
const KEEP = 0.04

/** The speech in a recording, from `silencedetect`'s log: without the silence at either end. */
export function speechIn(
  log: string,
  seconds: number,
): { start: number; end: number } {
  const starts = [...log.matchAll(/silence_start: (-?[\d.]+)/g)].map((found) =>
    Number(found[1]),
  )
  const ends = [...log.matchAll(/silence_end: (-?[\d.]+)/g)].map((found) =>
    Number(found[1]),
  )
  if (starts[0] <= 0.01 && (ends.length === 0 || ends[0] >= seconds - 0.01))
    throw new Error('The recording is silent')
  const start = starts[0] <= 0.01 ? ends[0] : 0
  const lastStart = starts.at(-1)
  const lastEnd = ends.at(-1)
  // The silence the recording ends in has no end, or ends with the recording.
  const runsOut =
    starts.length > ends.length ||
    (lastEnd !== undefined && lastEnd >= seconds - 0.01)
  const end = lastStart !== undefined && runsOut ? lastStart : seconds
  return {
    start: Math.max(0, start - KEEP),
    end: Math.min(seconds, end + KEEP),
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

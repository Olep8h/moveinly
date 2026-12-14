// Where to cut a long recording: the pieces between its pauses, and from them the stretches that
// make one line.
import type { Stretch } from './levels'
import type { PieceWord, Take } from './takes'

/** Shorter than this is a click, not a word, seconds. */
const CLICK = 0.1
/** Silence kept around a line: the quiet beginnings and ends of words are in it. */
const AROUND = 0.1
/** A pause inside a line is made no longer than this. */
export const LONGEST_PAUSE = 0.5

export function piecesIn(silences: Stretch[], seconds: number): Stretch[] {
  const pieces: Stretch[] = []
  let start = 0
  for (const silence of [...silences, { start: seconds, end: seconds }]) {
    if (silence.start - start > CLICK)
      pieces.push({ start, end: silence.start })
    start = silence.end
  }
  return pieces
}

export interface Cut {
  /** Put together in this order they are the line. */
  stretches: Stretch[]
  /** Ends cut in running speech, by recognition's times alone: to be listened to. */
  tight: string[]
}

export function cutOf(take: Take, heard: PieceWord[], pieces: Stretch[]): Cut {
  const words = heard.slice(take.from, take.to)
  const first = words[0]
  const last = words[words.length - 1]
  const before = take.from > 0 ? heard[take.from - 1] : undefined
  const after = take.to < heard.length ? heard[take.to] : undefined
  const tight: string[] = []
  const used = [...new Set(words.map((word) => word.piece))]

  let { start } = pieces[first.piece]
  if (before?.piece === first.piece) {
    start = (before.end + first.start) / 2
    tight.push(`no pause between "${before.text}" and "${first.text}"`)
  } else {
    const silence = start - (pieces[first.piece - 1]?.end ?? 0)
    start -= Math.min(AROUND, silence / 2)
  }
  let { end } = pieces[last.piece]
  if (after?.piece === last.piece) {
    end = (last.end + after.start) / 2
    tight.push(`no pause between "${last.text}" and "${after.text}"`)
  } else {
    const silence =
      last.piece + 1 < pieces.length
        ? pieces[last.piece + 1].start - end
        : Infinity
    end += Math.min(AROUND, silence / 2)
  }

  const stretches: Stretch[] = [{ start, end }]
  for (let index = 1; index < used.length; index++) {
    const pauseStart = pieces[used[index - 1]].end
    const pauseEnd = pieces[used[index]].start
    const isWhole =
      used[index] === used[index - 1] + 1 &&
      pauseEnd - pauseStart <= LONGEST_PAUSE
    if (isWhole) continue
    const here = stretches[stretches.length - 1]
    // Half of the longest pause on either side, and nothing of what is between (a cough).
    const half = (edge: number, limit: number) =>
      Math.min(LONGEST_PAUSE / 2, Math.abs(limit - edge) / 2)
    const left = half(pauseStart, pieces[used[index - 1] + 1].start)
    const right = half(pauseEnd, pieces[used[index] - 1].end)
    stretches.push({ start: pauseEnd - right, end: here.end })
    here.end = pauseStart + left
  }
  return { stretches, tight }
}

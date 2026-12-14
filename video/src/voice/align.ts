// The script's words get the times of the words speech recognition heard. The text is known, so
// recognition only says when: the subtitles keep the script's spelling, and a word it missed gets
// a time between its neighbours.
import { pairing, plain } from './pairing'
import type { HeardWord } from './pairing'
import type { ScriptWord } from './script'

export interface TimedWord {
  text: string
  start: number
  end: number
  /** What was recognised in its place; null when nothing was (its time is worked out). */
  heard: string | null
  /** How alike the two are, 0 to 1. */
  likeness: number
}

/** A word counts as recognised from this likeness on (one wrong letter in five). */
const RECOGNISED = 0.8
/** The least time a word without its own gets, seconds. */
const SHORTEST = 0.08

/** A stretch of time shared among words by how long they are. */
function share(
  words: ScriptWord[],
  start: number,
  end: number,
): { start: number; end: number }[] {
  const sizes = words.map((word) => Math.max(1, plain(word.spoken).length))
  const whole = sizes.reduce((sum, size) => sum + size, 0)
  let before = 0
  return sizes.map((size) => {
    const from = start + ((end - start) * before) / whole
    before += size
    return { start: from, end: start + ((end - start) * before) / whole }
  })
}

/** How far before a pause a word may be said to start and still be the one after it, seconds. */
const BEFORE_PAUSE = 0.1

/**
 * Recognition often lets a word begin with the pause before it. Such a word starts where the pause
 * ends, so it is not marked while nothing is said.
 */
export function outOfPauses<T extends { start: number; end: number }>(
  words: T[],
  pauses: { start: number; end: number }[],
): T[] {
  return words.map((word) => {
    const pause = pauses.find(
      ({ start, end }) =>
        word.start > start - BEFORE_PAUSE && word.start < end && word.end > end,
    )
    return pause ? { ...word, start: pause.end } : word
  })
}

/** Gives every word of a recording `seconds` long its time. */
export function alignWords(
  words: ScriptWord[],
  heard: HeardWord[],
  seconds: number,
): TimedWord[] {
  const timed: TimedWord[] = []
  let i = 0
  let j = 0
  for (const step of pairing(words, heard)) {
    const group = words.slice(i, i + step.words)
    const matched = heard.slice(j, j + step.heard)
    i += step.words
    j += step.heard
    if (group.length === 0) continue
    const times =
      matched.length > 0
        ? share(group, matched[0].start, matched[matched.length - 1].end)
        : group.map(() => ({ start: NaN, end: NaN }))
    group.forEach((word, index) =>
      timed.push({
        text: word.shown,
        ...times[index],
        heard:
          matched.length > 0
            ? matched.map((each) => each.text.trim()).join(' ')
            : null,
        likeness: step.alike,
      }),
    )
  }
  fillMissed(timed, words, seconds)
  return inOrder(timed, seconds)
}

/** Words that were not recognised get the time between their neighbours. */
function fillMissed(timed: TimedWord[], words: ScriptWord[], seconds: number) {
  for (let first = 0; first < timed.length; first++) {
    if (timed[first].heard !== null) continue
    let last = first
    while (last + 1 < timed.length && timed[last + 1].heard === null) last++
    let from = first
    let to = last
    let start = first > 0 ? timed[first - 1].end : 0
    let end = last + 1 < timed.length ? timed[last + 1].start : seconds
    if (end - start < SHORTEST * (last - first + 1)) {
      // No gap: recognition gave their time to a neighbour, so they share it with that one.
      if (first > 0) {
        from = first - 1
        start = timed[from].start
      } else if (last + 1 < timed.length) {
        to = last + 1
        end = timed[to].end
      }
    }
    share(words.slice(from, to + 1), start, end).forEach((time, index) =>
      Object.assign(timed[from + index], time),
    )
    first = last
  }
}

/** Times within the recording, each word starting no earlier than the one before. */
function inOrder(timed: TimedWord[], seconds: number): TimedWord[] {
  let earliest = 0
  return timed.map((word) => {
    const start = Math.min(seconds, Math.max(earliest, word.start))
    const end = Math.min(seconds, Math.max(start, word.end))
    earliest = start
    return { ...word, start, end }
  })
}

export interface Recognition {
  words: number
  recognised: number
  /** The words heard otherwise or not at all. */
  doubtful: { text: string; heard: string | null }[]
}

/** How well the recording matches the script: a check of the voice as much as of the times. */
export function recognitionOf(words: TimedWord[]): Recognition {
  const doubtful = words.filter((word) => word.likeness < RECOGNISED)
  return {
    words: words.length,
    recognised: words.length - doubtful.length,
    doubtful: doubtful.map(({ text, heard }) => ({ text, heard })),
  }
}

// The script's words get the times of the words speech recognition heard. The text is known, so
// recognition only says when: the subtitles keep the script's spelling, and a word it missed gets
// a time between its neighbours.
import type { ScriptWord } from './script'

/** A word as recognised, seconds from the start of its recording. */
export interface HeardWord {
  text: string
  start: number
  end: number
}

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
/** What it costs to leave a script's word without a heard one, and the other way round. */
const MISSED = 0.6
const EXTRA = 0.25
/** A written number may be heard as several words, two short words as one. */
const MAX_HEARD_PER_WORD = 8
const MAX_WORDS_PER_HEARD = 3
/** Words are heard as one only when the one is all of them: else one of them was missed. */
const JOINED = 0.9
/** The least time a word without its own gets, seconds. */
const SHORTEST = 0.08

/** Letters and digits only, without case and accents. */
export function plain(text: string): string {
  return text
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '')
}

/** 1 for the same text, 0 for nothing in common (edit distance over the longer one). */
export function likeness(a: string, b: string): number {
  const longer = Math.max(a.length, b.length)
  if (longer === 0) return 1
  let row = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++)
      next.push(
        Math.min(
          row[j] + 1,
          next[j - 1] + 1,
          row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
        ),
      )
    row = next
  }
  return 1 - row[b.length] / longer
}

interface Step {
  words: number
  heard: number
  alike: number
}

/** The cheapest way to walk both lists to their ends, as steps of so many words of each. */
function pairing(words: ScriptWord[], heard: HeardWord[]): Step[] {
  const said = words.map((word) => [plain(word.spoken), plain(word.shown)])
  const got = heard.map((word) => plain(word.text))
  /** Recognition may write a number in words or in digits: the better form counts. */
  const alike = (
    i: number,
    wordCount: number,
    j: number,
    heardCount: number,
  ) => {
    const right = got.slice(j, j + heardCount).join('')
    return Math.max(
      ...[0, 1].map((form) =>
        likeness(
          said
            .slice(i, i + wordCount)
            .map((forms) => forms[form])
            .join(''),
          right,
        ),
      ),
    )
  }
  const cost = Array.from({ length: words.length + 1 }, () =>
    new Array<number>(heard.length + 1).fill(Infinity),
  )
  const step = cost.map((row) => row.map((): Step | null => null))
  cost[words.length][heard.length] = 0
  for (let i = words.length; i >= 0; i--)
    for (let j = heard.length; j >= 0; j--) {
      const offer = (price: number, next: Step) => {
        if (i + next.words > words.length || j + next.heard > heard.length)
          return
        const total = price + cost[i + next.words][j + next.heard]
        if (total < cost[i][j]) {
          cost[i][j] = total
          step[i][j] = next
        }
      }
      if (i < words.length && j < heard.length) {
        for (let count = 1; count <= MAX_HEARD_PER_WORD; count++) {
          if (j + count > heard.length) break
          const a = alike(i, 1, j, count)
          offer(1 - a, { words: 1, heard: count, alike: a })
        }
        for (let count = 2; count <= MAX_WORDS_PER_HEARD; count++) {
          if (i + count > words.length) break
          const a = alike(i, count, j, 1)
          if (a >= JOINED)
            offer(count * (1 - a), { words: count, heard: 1, alike: a })
        }
      }
      if (i < words.length) offer(MISSED, { words: 1, heard: 0, alike: 0 })
      if (j < heard.length) offer(EXTRA, { words: 0, heard: 1, alike: 0 })
    }
  const steps: Step[] = []
  for (let i = 0, j = 0; i < words.length || j < heard.length;) {
    const next = step[i][j]
    if (!next) throw new Error('No way through the words')
    steps.push(next)
    i += next.words
    j += next.heard
  }
  return steps
}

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

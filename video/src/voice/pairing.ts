// Which heard words are which words of the script: an alignment that bears small misrecognitions,
// numbers written in digits or in words, words heard joined or apart, missed and extra ones.
import { numberInWords } from './numbers'
import type { ScriptWord } from './script'

/** A word as recognised, seconds from the start of its recording. */
export interface HeardWord {
  text: string
  start: number
  end: number
}

/** What it costs to leave a script's word without a heard one, and the other way round. */
const MISSED = 0.6
const EXTRA = 0.25
/** A written number may be heard as several words, two short words as one. */
const MAX_HEARD_PER_WORD = 8
const MAX_WORDS_PER_HEARD = 3
/** Several words are one of the script's only when they are at least this much like it. */
const APART = 0.5
/** Words are heard as one only when the one is all of them: else one of them was missed. */
const JOINED = 0.9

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

/** So many words of each list taken together, and how alike they are (0 when one has none). */
export interface Step {
  words: number
  heard: number
  alike: number
}

/** "5" as "pet": recognition writes numbers in digits where the script has words. */
const inWords = (text: string): string =>
  /^\d{1,6}$/.test(text) ? plain(numberInWords(Number(text))) : text

/**
 * The cheapest way to walk the script's words to their end from any heard word on. With `openEnd` it
 * may stop before the heard words do: the script's words are looked for inside a longer recording.
 */
export function pairings(
  words: ScriptWord[],
  heard: HeardWord[],
  openEnd: boolean,
): { costFrom: (j: number) => number; stepsFrom: (j: number) => Step[] } {
  const said = words.map((word) => [
    plain(word.spoken),
    plain(word.shown),
    inWords(plain(word.spoken)),
  ])
  const got = heard.map((word) => plain(word.text))
  /** Recognition may write a number in words or in digits: the best form counts. */
  const alike = (
    i: number,
    wordCount: number,
    j: number,
    heardCount: number,
  ) => {
    const right = got.slice(j, j + heardCount).join('')
    return Math.max(
      ...[0, 1, 2].map((form) => {
        const left = said
          .slice(i, i + wordCount)
          .map((forms) => forms[form])
          .join('')
        return Math.max(likeness(left, right), likeness(left, inWords(right)))
      }),
    )
  }
  const cost = Array.from({ length: words.length + 1 }, () =>
    new Array<number>(heard.length + 1).fill(Infinity),
  )
  const step = cost.map((row) => row.map((): Step | null => null))
  if (openEnd) cost[words.length].fill(0)
  else cost[words.length][heard.length] = 0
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
          if (count > 1 && a < APART) continue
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
  return {
    costFrom: (from) => cost[0][from],
    stepsFrom: (from) => {
      const steps: Step[] = []
      for (
        let i = 0, j = from;
        i < words.length || (!openEnd && j < heard.length);
      ) {
        const next = step[i][j]
        if (!next) throw new Error('No way through the words')
        steps.push(next)
        i += next.words
        j += next.heard
      }
      return steps
    },
  }
}

/** The whole script against everything heard. */
export function pairing(words: ScriptWord[], heard: HeardWord[]): Step[] {
  return pairings(words, heard, false).stepsFrom(0)
}

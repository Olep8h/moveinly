// The lines of the script inside one long recording, where a line may be said more than once, begun
// and broken off, or said wrongly. The last whole take of each line counts. A line without one is a
// problem to be shown, never a guess: the film would be wrong and look right.
import { pairings, plain } from './pairing'
import { spokenText } from './script'
import type { HeardWord } from './pairing'
import type { ScriptLine } from './script'

/** A heard word, seconds from the start of the recording, and the piece between two pauses it is in. */
export interface PieceWord extends HeardWord {
  piece: number
}

/** A stretch of heard words, `from` up to but not including `to`, that is a line or tries to be. */
export interface Take {
  from: number
  to: number
}

interface Attempt extends Take {
  cost: number
  /** Why it is not the whole line; empty when it is. */
  faults: string[]
  /** Little things heard otherwise: worth a look, not a reason to refuse. */
  doubts: string[]
  /** The words not heard exactly, as `plain` has them. */
  misheard: string[]
}

export interface Chosen {
  /** One per line, in the script's order; complete only when there are no problems. */
  takes: Take[]
  problems: string[]
  notes: string[]
}

/** An attempt costs at most this much a word; over it, it is something else. */
const SOMETHING_ELSE = 0.5
/** A word less alike than this was not misheard but another word. */
const ANOTHER_WORD = 0.5
/** Words this short are sometimes not heard at all, and these heard as anything. */
const LITTLE = 2
const SHORT = 3

export const atTime = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(1).padStart(4, '0')}`

const quoted = (words: string[]) => words.map((word) => `"${word}"`).join(', ')

function attemptFrom(
  line: ScriptLine,
  heard: PieceWord[],
  found: ReturnType<typeof pairings>,
  from: number,
): Attempt | null {
  const missed: { text: string; isLittle: boolean }[] = []
  const others: string[] = []
  const nearly: string[] = []
  const repeatable: string[] = []
  const extra: string[] = []
  let i = 0
  let j = from
  let first = -1
  let to = from
  /** Extra words count once a word of the line follows them. */
  let waiting: string[] = []
  for (const step of found.stepsFrom(from)) {
    const words = line.words.slice(i, i + step.words)
    const got = heard.slice(j, j + step.heard)
    i += step.words
    j += step.heard
    const gotText = got.map((word) => word.text).join(' ')
    if (words.length === 0) {
      waiting.push(gotText)
      continue
    }
    const text = words.map((word) => word.shown).join(' ')
    const size = plain(words.map((word) => word.spoken).join('')).length
    if (got.length === 0) {
      missed.push({ text, isLittle: size <= LITTLE })
      continue
    }
    if (first < 0) first = j - step.heard
    else extra.push(...waiting)
    waiting = []
    to = j
    if (step.alike === 1) continue
    const otherwise = `"${text}" was heard as "${gotText}"`
    if (step.alike < ANOTHER_WORD && size > SHORT) others.push(otherwise)
    else nearly.push(otherwise)
    repeatable.push(...words.map((word) => plain(word.spoken)))
  }
  // Begun by a word that is not the line's: the attempt from the next word on is the same.
  if (first !== from) return null
  const faults = [...others]
  const missedText = `${quoted(missed.map(({ text }) => text))} not heard`
  // One little word may be lost by recognition; two are a sign that they were not said.
  const isLost = missed.length === 1 && missed[0].isLittle
  if (missed.length > 0 && !isLost) faults.push(missedText)
  if (extra.length > 0) faults.push(`also heard inside it: ${quoted(extra)}`)
  const doubts = isLost ? [...nearly, missedText] : nearly
  return {
    from,
    to,
    cost: found.costFrom(from),
    faults,
    doubts,
    misheard: repeatable,
  }
}

const overlap = (a: Take, b: Take) => a.from < b.to && b.from < a.to

/** The attempts at a line, none over another, in the order they were said. */
function attemptsAt(line: ScriptLine, heard: PieceWord[]): Attempt[] {
  const found = pairings(line.words, heard, true)
  const best: Attempt[] = []
  const candidates = heard
    .map((_, from) => attemptFrom(line, heard, found, from))
    .filter((each) => each !== null)
    .filter(({ cost }) => cost <= SOMETHING_ELSE * line.words.length)
    .sort((a, b) => a.cost - b.cost || b.from - a.from)
  for (const each of candidates)
    if (!best.some((other) => overlap(each, other))) best.push(each)
  return best.sort((a, b) => a.from - b.from)
}

/**
 * The last whole take of every line. `accepted` names lines that were listened to: for those the
 * nearest attempt is good enough when there is no whole one.
 */
export function chooseTakes(
  lines: ScriptLine[],
  heard: PieceWord[],
  accepted: string[] = [],
): Chosen {
  const stray = accepted.find((id) => !lines.some((line) => line.id === id))
  if (stray !== undefined)
    throw new Error(
      `There is no line "${stray}" to accept; the lines are ${lines.map(({ id }) => id).join(', ')}`,
    )
  const textOf = (take: Take) =>
    `${heard
      .slice(take.from, take.to)
      .map((word) => word.text)
      .join(' ')}" (at ${atTime(heard[take.from].start)})`

  const chosen = new Map<string, Attempt>()
  const problems = new Map<string, string>()
  const notes = new Map<string, string>()
  // A short line may be a part of a longer one: the longer ones choose first.
  const longestFirst = lines
    .map((line, index) => ({ line, index }))
    .sort(
      (a, b) => b.line.words.length - a.line.words.length || b.index - a.index,
    )
  for (const { line } of longestFirst) {
    const attempts = attemptsAt(line, heard).filter(
      (each) => ![...chosen.values()].some((taken) => overlap(each, taken)),
    )
    const whole = attempts.filter(({ faults }) => faults.length === 0).at(-1)
    const nearest = attempts.reduce<Attempt | undefined>(
      (best, each) => (best && best.cost < each.cost ? best : each),
      undefined,
    )
    if (whole) {
      chosen.set(line.id, whole)
      const said = [...whole.doubts]
      const later = attempts.at(-1)
      if (later && later !== whole)
        said.push(
          `a later attempt is not whole (${later.faults.join('; ')}), so the one at ${atTime(heard[whole.from].start)} is used`,
        )
      if (said.length > 0) notes.set(line.id, `${line.id}: ${said.join('; ')}`)
    } else if (nearest && accepted.includes(line.id)) {
      chosen.set(line.id, nearest)
      notes.set(
        line.id,
        `${line.id}: accepted although ${nearest.faults.join('; ')}`,
      )
    } else {
      problems.set(
        line.id,
        [
          `${line.id} was not found whole.`,
          `  the script: "${spokenText(line)}"`,
          nearest
            ? `  heard:      "${textOf(nearest)}`
            : '  heard:      nothing like it',
          ...(nearest ? [`  why not:    ${nearest.faults.join('; ')}`] : []),
        ].join('\n'),
      )
    }
  }
  // "Menší už se nejde. Menší už se vejde.": the first sounds nearly right and the second is only a
  // part of the line. A word misheard and then said again was a mistake, not a misrecognition.
  const isUsed = (index: number) =>
    [...chosen.values()].some(({ from, to }) => index >= from && index < to)
  for (const line of lines) {
    const take = chosen.get(line.id)
    if (!take || accepted.includes(line.id)) continue
    const again = heard.find(
      (word, index) =>
        index >= take.to &&
        !isUsed(index) &&
        take.misheard.includes(plain(word.text)),
    )
    if (again)
      problems.set(
        line.id,
        [
          `${line.id} was corrected, but not repeated whole.`,
          `  the script: "${spokenText(line)}"`,
          `  heard:      "${textOf(take)}`,
          `  why not:    ${take.doubts.join('; ')}, and "${again.text}" again at ${atTime(again.start)}`,
        ].join('\n'),
      )
  }
  const inOrder = <T>(found: Map<string, T>): T[] =>
    lines.flatMap(({ id }) => found.get(id) ?? [])
  return {
    takes: inOrder(chosen).map(({ from, to }) => ({ from, to })),
    problems: inOrder(problems),
    notes: inOrder(notes),
  }
}

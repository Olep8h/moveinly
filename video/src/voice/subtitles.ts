// Which words stand on screen when. Words come in pages of at most two lines; a page is there
// whole, and the word being said is marked.
import { FPS } from '../motion/time'
import type { Cue } from './schedule'
import type { VoiceWord } from './voiceFile'

/** Two lines of the subtitles' type in the safe area. */
export const PAGE_LETTERS = 46
/** A sentence this short (a name, "Ano.") does not get a page of its own. */
const SHORT_SENTENCE = 12
/** A page comes this long before its first word, seconds. */
const EARLY = 0.1

/** A page of subtitles: milliseconds from the scene's start. */
export interface Page {
  words: { text: string; startMs: number }[]
  fromMs: number
  /** When the next page comes; Infinity for the last, which stays to the scene's end. */
  untilMs: number
}

const lettersOf = (words: readonly { text: string }[]) =>
  words.reduce((sum, word) => sum + word.text.length + 1, -1)

/** A Czech line never ends with a one-letter word: "z e-shopu", "A co". */
const holdsNext = (word: { text: string }) => /^\p{L}$/u.test(word.text)

const endsSentence = (word: { text: string }) => /[.!?…]["“”]?$/.test(word.text)

/**
 * A sentence too long for one page is cut into even parts, after a comma when there is one near
 * the even place.
 */
function cutSentence<T extends { text: string }>(words: T[]): T[][] {
  if (lettersOf(words) <= PAGE_LETTERS || words.length < 2) return [words]
  const target = lettersOf(words) / Math.ceil(lettersOf(words) / PAGE_LETTERS)
  let best = 1
  let bestScore = Infinity
  for (let count = 1; count < words.length; count++) {
    const length = lettersOf(words.slice(0, count))
    if (length > PAGE_LETTERS && count > 1) break
    if (holdsNext(words[count - 1])) continue
    const comma = /[,;:–]$/.test(words[count - 1].text) ? PAGE_LETTERS / 4 : 0
    const score = Math.abs(length - target) - comma
    if (score < bestScore) {
      best = count
      bestScore = score
    }
  }
  return [words.slice(0, best), ...cutSentence(words.slice(best))]
}

/** A line's words in pages: a sentence a page, a very short one together with the next. */
export function pagesOf<T extends { text: string }>(words: T[]): T[][] {
  const sentences: T[][] = [[]]
  words.forEach((word, index) => {
    sentences[sentences.length - 1].push(word)
    if (endsSentence(word) && index < words.length - 1) sentences.push([])
  })
  const joined: T[][] = []
  for (const sentence of sentences) {
    const last = joined.at(-1)
    if (
      last &&
      lettersOf(last) <= SHORT_SENTENCE &&
      lettersOf([...last, ...sentence]) <= PAGE_LETTERS
    )
      last.push(...sentence)
    else joined.push([...sentence])
  }
  return joined.flatMap((sentence) => cutSentence(sentence))
}

/** The pages of a scene's lines, in the scene's time. */
export function scenePages(cues: Cue[]): Page[] {
  const pages = cues.flatMap((cue) =>
    pagesOf<VoiceWord>(cue.line.words).map((words) =>
      words.map((word) => ({
        text: word.text,
        startMs: (cue.from / FPS + word.start) * 1000,
      })),
    ),
  )
  const comes = pages.map((words, index) =>
    index === 0 ? 0 : words[0].startMs - EARLY * 1000,
  )
  return pages.map((words, index) => ({
    words,
    fromMs: comes[index],
    untilMs: comes[index + 1] ?? Infinity,
  }))
}

export function pageAt(pages: Page[], ms: number): Page | undefined {
  return pages.find((page) => ms >= page.fromMs && ms < page.untilMs)
}

/** The place of the word being said (it stays marked until the next one); -1 before the first. */
export function currentWord(page: Page, ms: number): number {
  return page.words.filter((word) => ms >= word.startMs).length - 1
}

/** Words in groups that stay on one line: a one-letter word with the next one. */
export function unbroken<T extends { text: string }>(words: T[]): T[][] {
  const groups: T[][] = []
  for (const word of words) {
    const last = groups.at(-1)
    if (last && holdsNext(last[last.length - 1])) last.push(word)
    else groups.push([word])
  }
  return groups
}

// The rounds of two: asked after the nine rounds only while the first two styles are too close to
// tell apart, at most twice (design: "Mechanic"). Pure: the browser asks by it, and the server
// checks with it that the answers are a whole quiz.
import { DUEL_PHOTOS } from './quizPhotos'
import { ROUND_IDS, photosOfRound } from './quiz'
import { TASTE_STYLE_IDS } from './styles'
import type { QuizPhoto } from './quizPhoto'
import type { RoundId } from './quiz'
import type { TasteStyleId } from './styles'

export type DuelPair = [TasteStyleId, TasteStyleId]

/** A round of two that was answered. */
export interface Duel {
  pair: DuelPair
  winner: TasteStyleId
}

export interface RankedStyle {
  style: TasteStyleId
  /** How often it was picked out of how often it was shown. */
  score: number
}

export const MAX_DUELS = 2

/** With fewer photos picked than this the quiz cannot tell a style. */
export const MIN_PICKS_FOR_STYLE = 3

/** One pick of the four showings of a style: closer than this is "close". */
const CLOSE = 0.25

/** Scores are ratios of small numbers: equal ones may differ in the last digits. */
const EPSILON = 1e-9

export const isStyleTold = (picks: Record<RoundId, string[]>): boolean =>
  ROUND_IDS.reduce((sum, round) => sum + picks[round].length, 0) >=
  MIN_PICKS_FOR_STYLE

/** The winner of the last round these two had, if they had one. */
function lastWinner(
  duels: readonly Duel[],
  a: TasteStyleId,
  b: TasteStyleId,
): TasteStyleId | null {
  const met = duels.filter(({ pair }) => pair.includes(a) && pair.includes(b))
  return met.at(-1)?.winner ?? null
}

/** Every style with its score, the best first; equal ones by the round of two they had, else by the list. */
export function rankStyles(
  picks: Record<RoundId, string[]>,
  duels: readonly Duel[],
): RankedStyle[] {
  const tally = new Map(
    TASTE_STYLE_IDS.map((style) => [style, { shown: 0, picked: 0 }]),
  )
  const add = (style: TasteStyleId, weight: number, isPicked: boolean) => {
    const entry = tally.get(style)
    if (!entry) return
    entry.shown += weight
    if (isPicked) entry.picked += weight
  }
  for (const round of ROUND_IDS) {
    for (const photo of photosOfRound(round)) {
      const isPicked = picks[round].includes(photo.id)
      add(photo.style, 1, isPicked)
      if (photo.secondStyle) add(photo.secondStyle, 0.5, isPicked)
    }
  }
  for (const { pair, winner } of duels)
    for (const style of pair) add(style, 1, style === winner)

  return TASTE_STYLE_IDS.map((style, index) => {
    const { shown, picked } = tally.get(style) ?? { shown: 0, picked: 0 }
    return { style, index, score: shown === 0 ? 0 : picked / shown }
  })
    .sort((a, b) => {
      if (Math.abs(a.score - b.score) > EPSILON) return b.score - a.score
      const winner = lastWinner(duels, a.style, b.style)
      if (winner === a.style) return -1
      if (winner === b.style) return 1
      return a.index - b.index
    })
    .map(({ style, score }) => ({ style, score }))
}

/**
 * The two styles to ask about next, or null when the order is settled (or cannot be told): the
 * first two while they are close; after the first such round also the second and the third when
 * they are equal, since the result names two styles.
 */
export function nextDuel(
  picks: Record<RoundId, string[]>,
  duels: readonly Duel[],
): DuelPair | null {
  if (duels.length >= MAX_DUELS || !isStyleTold(picks)) return null
  const [first, second, third] = rankStyles(picks, duels)
  if (second.score <= 0) return null
  if (first.score - second.score <= CLOSE + EPSILON)
    return [first.style, second.style]
  if (duels.length > 0 && second.score - third.score <= EPSILON)
    return [second.style, third.style]
  return null
}

/** The photos of a round of two, one of each style: the second one for a style that had a round before. */
export function duelPhotos(
  pair: DuelPair,
  before: readonly Duel[],
): [QuizPhoto, QuizPhoto] {
  const photoOf = (style: TasteStyleId) => {
    const photos = DUEL_PHOTOS.filter((photo) => photo.style === style)
    const seen = before.filter((duel) => duel.pair.includes(style)).length
    return photos[seen % photos.length]
  }
  return [photoOf(pair[0]), photoOf(pair[1])]
}

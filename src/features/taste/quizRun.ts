// One attempt at the taste quiz: which round is shown, the photos picked so far, and the order
// the photos of each round are shown in (shuffled once, so a photo's place in the grid does not
// sway the choice; the rounds keep their order). Nothing here is stored.
import { QUIZ_VERSION, ROUND_IDS, photosOfRound } from '#/domain'
import type { RoundId, TasteAnswers } from '#/domain'

/** A round takes one or two photos. */
export const MAX_PICKS = 2

export interface QuizRunState {
  /** Index into `ROUND_IDS`. */
  round: number
  picks: Record<RoundId, string[]>
  order: Record<RoundId, string[]>
}

function byRound<T>(make: (round: RoundId) => T): Record<RoundId, T> {
  return Object.fromEntries(
    ROUND_IDS.map((round) => [round, make(round)]),
  ) as Record<RoundId, T>
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function startRun(random: () => number): QuizRunState {
  return {
    round: 0,
    picks: byRound(() => []),
    order: byRound((round) =>
      shuffled(
        photosOfRound(round).map((photo) => photo.id),
        random,
      ),
    ),
  }
}

export function currentRound(state: QuizRunState): RoundId {
  return ROUND_IDS[state.round]
}

/** Picks the photo, or takes the pick back. A third pick is refused. */
export function togglePick(
  state: QuizRunState,
  photoId: string,
): QuizRunState | 'too-many' {
  const round = currentRound(state)
  if (!state.order[round].includes(photoId)) return state
  const picks = state.picks[round]
  if (picks.includes(photoId))
    return {
      ...state,
      picks: { ...state.picks, [round]: picks.filter((id) => id !== photoId) },
    }
  if (picks.length >= MAX_PICKS) return 'too-many'
  return { ...state, picks: { ...state.picks, [round]: [...picks, photoId] } }
}

export function canGoOn(state: QuizRunState): boolean {
  const count = state.picks[currentRound(state)].length
  return count >= 1 && count <= MAX_PICKS
}

export function isLastRound(state: QuizRunState): boolean {
  return state.round === ROUND_IDS.length - 1
}

export function nextRound(state: QuizRunState): QuizRunState {
  if (!canGoOn(state) || isLastRound(state)) return state
  return { ...state, round: state.round + 1 }
}

export function previousRound(state: QuizRunState): QuizRunState {
  if (state.round === 0) return state
  return { ...state, round: state.round - 1 }
}

export function answersOf(state: QuizRunState): TasteAnswers {
  return { quizVersion: QUIZ_VERSION, picks: state.picks }
}

// Answers of the second quiz for tests (test-only): boho in all four of its rounds, rustic in the
// two others it has, and nothing in the rest.
import { ROUND_IDS, photosOfRound } from './quiz'
import type { RoundId } from './quiz'
import type { TasteAnswersV2 } from './answers'
import type { TasteStyleId } from './styles'

/** Picks the photos of these styles, each in as many of its rounds as said, from the first on. */
export function picking(
  counts: Partial<Record<TasteStyleId, number>>,
): Record<RoundId, string[]> {
  const left = { ...counts }
  return Object.fromEntries(
    ROUND_IDS.map((round) => [
      round,
      photosOfRound(round)
        .filter((photo) => {
          const count = left[photo.style] ?? 0
          if (count > 0) left[photo.style] = count - 1
          return count > 0
        })
        .map((photo) => photo.id),
    ]),
  ) as Record<RoundId, string[]>
}

export const BOHO: TasteAnswersV2 = {
  quizVersion: 2,
  picks: picking({ boho: 4, rustic: 2 }),
  duels: [],
  palettes: ['warm'],
  materials: ['rattan', 'wood'],
  adjustments: {},
}

// Answers used by the taste tests: the scandinavian photo in L1, L3, L5, B, K and the rustic one in L2, L4, L6.
import type { TasteAnswers } from '#/domain'

export const PICKS_A: TasteAnswers = {
  quizVersion: 1,
  picks: {
    L1: ['scandinavian-pexels-9565782'],
    L2: ['rustic-pexels-9899840'],
    L3: ['scandinavian-pexels-10767386'],
    L4: ['rustic-pexels-35433980'],
    L5: ['scandinavian-pexels-19866414'],
    L6: ['rustic-unsplash-G8kRVwlZK3Q'],
    B: ['scandinavian-pexels-3705536'],
    K: ['scandinavian-pexels-19966790'],
  },
}

/** `PICKS_A` with the classic photo in L1. */
export const PICKS_B: TasteAnswers = {
  ...PICKS_A,
  picks: { ...PICKS_A.picks, L1: ['classic-pexels-5806989'] },
}

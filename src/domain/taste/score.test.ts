import { describe, expect, it } from 'vitest'
import type { V1RoundId } from './quizV1'
import type { TasteAnswersV1 } from './answers'
import { checkAnswers } from './answers'
import type { TasteProfile } from './score'
import {
  leadingStyles,
  scoreQuiz,
  topMaterials,
  topOf,
  topPalettes,
} from './score'

// The scandinavian photo in L1, L3, L5, B, K and the rustic one in L2, L4, L6.
const PICKS_A: TasteAnswersV1 = {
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

function withPicks(
  changes: Partial<Record<V1RoundId, string[]>>,
): TasteAnswersV1 {
  return { ...PICKS_A, picks: { ...PICKS_A.picks, ...changes } }
}

function profileWithStyles(scores: Record<string, number>): TasteProfile {
  const profile = scoreQuiz(PICKS_A)
  const styles = Object.fromEntries(
    Object.keys(profile.styles).map((style) => [style, scores[style] ?? 0]),
  ) as TasteProfile['styles']
  return { ...profile, styles }
}

describe('scoreQuiz, version 1', () => {
  it('scores a style by how often it was picked out of how often it was shown', () => {
    const { styles } = scoreQuiz(PICKS_A)
    expect(styles.scandinavian).toBe(1)
    // 3 rustic photos picked plus half of the picked scandinavian bedroom, out of 5 shown plus two halves.
    expect(styles.rustic).toBeCloseTo(3.5 / 6)
    expect(styles.boho).toBe(0)
  })

  it('scores palettes the same way', () => {
    expect(scoreQuiz(PICKS_A).palettes.light).toBeCloseTo(3 / 5)
  })

  it('leaves out materials shown only once', () => {
    const answers = withPicks({
      L1: ['japandi-pexels-29383010'],
      L5: ['classic-pexels-18845898'],
    })
    const { materials } = scoreQuiz(answers)
    expect(materials).not.toHaveProperty('plaster')
    expect(materials).not.toHaveProperty('leather')
    expect(materials.brick).toBe(0)
  })

  it('records the version of the quiz', () => {
    expect(scoreQuiz(PICKS_A).quizVersion).toBe(1)
  })
})

describe('leadingStyles', () => {
  it('names the leading styles', () => {
    expect(leadingStyles(scoreQuiz(PICKS_A))).toEqual([
      'scandinavian',
      'rustic',
    ])
  })

  it('adds a third style when it scores at least half of the first', () => {
    expect(
      leadingStyles(
        profileWithStyles({ boho: 0.8, japandi: 0.5, classic: 0.4 }),
      ),
    ).toEqual(['boho', 'japandi', 'classic'])
    expect(
      leadingStyles(
        profileWithStyles({ boho: 0.8, japandi: 0.5, classic: 0.3 }),
      ),
    ).toEqual(['boho', 'japandi'])
  })
})

describe('topOf', () => {
  it('gives the highest scores first, ties in the order of the record', () => {
    expect(topOf({ a: 0.2, b: 0.5, c: 0.5, d: 0.1 }, 3)).toEqual([
      'b',
      'c',
      'a',
    ])
  })
})

describe('checkAnswers, version 1', () => {
  it('accepts a whole quiz', () => {
    expect(checkAnswers(PICKS_A)).toEqual(PICKS_A)
    const two = withPicks({
      L1: ['scandinavian-pexels-9565782', 'classic-pexels-5806989'],
    })
    expect(checkAnswers(two)).toEqual(two)
  })

  it('refuses answers that are not a whole quiz', () => {
    const { K: _kitchen, ...withoutKitchen } = PICKS_A.picks
    const refused: unknown[] = [
      { ...PICKS_A, picks: withoutKitchen },
      {
        ...PICKS_A,
        picks: { ...PICKS_A.picks, X: ['scandinavian-pexels-9565782'] },
      },
      { ...PICKS_A, quizVersion: 2 },
      { ...PICKS_A, quizVersion: 3 },
      { ...PICKS_A, profile: {} },
      withPicks({
        L1: [
          'scandinavian-pexels-9565782',
          'classic-pexels-5806989',
          'japandi-pexels-29383010',
        ],
      }),
      withPicks({ L1: [] }),
      withPicks({ L1: ['minimal-pexels-6615908'] }),
      withPicks({ L1: ['nothing-pexels-1'] }),
      withPicks({
        L1: ['scandinavian-pexels-9565782', 'scandinavian-pexels-9565782'],
      }),
      { ...PICKS_A, picks: { ...PICKS_A.picks, L1: [42] } },
      'quiz',
      null,
    ]
    for (const input of refused) expect(checkAnswers(input)).toBeNull()
  })
})

describe('topPalettes and topMaterials', () => {
  // As a profile comes back from jsonb: keys in another order than the lists.
  const stored: TasteProfile = {
    quizVersion: 1,
    styles: scoreQuiz(PICKS_A).styles,
    palettes: { dark: 0, warm: 0.25, light: 0.25, neutral: 0.25, colourful: 0 },
    materials: { stone: 0.5, wood: 0, fabric: 0.5, 'light-wood': 0.5 },
  }

  it('breaks ties in the order of the lists, whatever the order of the record', () => {
    expect(topPalettes(stored, 2)).toEqual(['light', 'neutral'])
    expect(topMaterials(stored, 3)).toEqual(['light-wood', 'fabric', 'stone'])
  })

  it('leaves out what was never picked', () => {
    const one: TasteProfile = {
      ...stored,
      palettes: { light: 0.5, neutral: 0, warm: 0, dark: 0, colourful: 0 },
      materials: { fabric: 0.2, wood: 0 },
    }
    expect(topPalettes(one, 2)).toEqual(['light'])
    expect(topMaterials(one, 3)).toEqual(['fabric'])
  })
})

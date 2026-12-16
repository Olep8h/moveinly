import { describe, expect, it } from 'vitest'
import { BOHO, picking } from './answersV2.fixture'
import { checkAnswers } from './answers'
import { correctStyle, styleLevel } from './correct'
import {
  leadingStyles,
  resultMaterials,
  resultPalettes,
  scoreQuiz,
  topMaterials,
  topPalettes,
} from './score'
import { STYLE_IDS, TASTE_STYLE_IDS } from './styles'
import type { TasteAnswersV2 } from './answers'

const answers = (changes: Partial<TasteAnswersV2>): TasteAnswersV2 => ({
  ...BOHO,
  ...changes,
})

describe('scoreQuiz, version 2', () => {
  it('scores all nine styles out of their four showings', () => {
    const profile = scoreQuiz(BOHO)
    expect(profile.quizVersion).toBe(2)
    expect(Object.keys(profile.styles).sort()).toEqual(
      [...TASTE_STYLE_IDS].sort(),
    )
    expect(profile.styles.boho).toBe(1)
    expect(profile.styles.rustic).toBe(0.5)
    expect(profile.styles.modern).toBe(0)
    expect(leadingStyles(profile)).toEqual(['boho', 'rustic'])
  })

  it('keeps the winner of the round of two first when the two end equal', () => {
    const tied = answers({
      picks: picking({ boho: 2, rustic: 2 }),
      duels: [
        { pair: ['boho', 'rustic'], winner: 'boho' },
        { pair: ['boho', 'rustic'], winner: 'rustic' },
      ],
    })
    const profile = scoreQuiz(tied)
    expect(profile.styles.boho).toBeCloseTo(profile.styles.rustic)
    expect(leadingStyles(profile)).toEqual(['rustic', 'boho'])
    // Also as it comes back from jsonb, with its keys in another order.
    expect(
      leadingStyles(
        JSON.parse(JSON.stringify(profile)) as ReturnType<typeof scoreQuiz>,
      ),
    ).toEqual(['rustic', 'boho'])
  })

  it('takes colours and materials from what was picked directly; the photos count half', () => {
    const profile = scoreQuiz(BOHO)
    expect(profile.palettes.warm).toBe(1)
    // Colourful: one photo of the three shown was picked (the sofa among plants).
    expect(profile.palettes.colourful).toBeCloseTo((1 / 3) * 0.5)
    expect(topPalettes(profile, 1)).toEqual(['warm'])
    expect(profile.materials.rattan).toBe(1)
    expect(profile.materials.wood).toBe(1)
    expect(profile.materials.fabric).toBeLessThanOrEqual(0.5)
    expect(new Set(topMaterials(profile, 2))).toEqual(
      new Set(['rattan', 'wood']),
    )
    // Shown once: it says nothing about the person.
    expect(profile.materials).not.toHaveProperty('plaster')
  })

  it('cannot tell a style from fewer than three picks, and still knows the colours', () => {
    const profile = scoreQuiz(answers({ picks: picking({ boho: 2 }) }))
    expect(leadingStyles(profile)).toEqual([])
    expect(STYLE_IDS.map((style) => profile.styles[style])).toEqual(
      STYLE_IDS.map(() => 0),
    )
    expect(topPalettes(profile, 1)).toEqual(['warm'])
  })
})

describe('correcting the result', () => {
  it('moves a style by a quarter a step, two steps at most each way', () => {
    let corrected = correctStyle(BOHO, 'modern', 1)
    expect(scoreQuiz(corrected).styles.modern).toBe(0.25)
    corrected = correctStyle(corrected, 'modern', 1)
    corrected = correctStyle(corrected, 'modern', 1)
    expect(styleLevel(corrected, 'modern')).toBe(2)
    expect(scoreQuiz(corrected).styles.modern).toBe(0.5)
    expect(checkAnswers(corrected)).toEqual(corrected)
  })

  it('never leaves 0 to 1, and back at the start leaves nothing behind', () => {
    const more = correctStyle(BOHO, 'boho', 1)
    expect(scoreQuiz(more).styles.boho).toBe(1)
    const less = correctStyle(BOHO, 'classic', -1)
    expect(scoreQuiz(less).styles.classic).toBe(0)
    expect(correctStyle(less, 'classic', 1).adjustments).toEqual({})
  })

  it('changes who leads', () => {
    const corrected = correctStyle(correctStyle(BOHO, 'boho', -1), 'boho', -1)
    // Boho 0.5 and rustic 0.5: the one that led stays first.
    expect(leadingStyles(scoreQuiz(corrected))).toEqual(['boho', 'rustic'])
    expect(
      leadingStyles(scoreQuiz(correctStyle(corrected, 'rustic', 1))),
    ).toEqual(['rustic', 'boho'])
  })

  it('tells a style by hand when the photos could not', () => {
    const unknown = answers({ picks: picking({}) })
    expect(
      leadingStyles(scoreQuiz(correctStyle(unknown, 'modern', 1))),
    ).toEqual(['modern'])
  })
})

describe('checkAnswers, version 2', () => {
  it('accepts a whole quiz, also with no photo picked and no colour or material', () => {
    expect(checkAnswers(BOHO)).toEqual(BOHO)
    const none = answers({ picks: picking({}), palettes: [], materials: [] })
    expect(checkAnswers(none)).toEqual(none)
  })

  it('accepts exactly the rounds of two that were due', () => {
    const picks = picking({ boho: 3, rustic: 2 })
    const asked = answers({
      picks,
      duels: [{ pair: ['boho', 'rustic'], winner: 'boho' }],
    })
    expect(checkAnswers(asked)).toEqual(asked)
    const refused: TasteAnswersV2[] = [
      // Due and not answered.
      answers({ picks, duels: [] }),
      // Not due.
      answers({ duels: [{ pair: ['boho', 'rustic'], winner: 'boho' }] }),
      // Another pair, or a winner that was not shown.
      answers({
        picks,
        duels: [{ pair: ['boho', 'classic'], winner: 'boho' }],
      }),
      answers({
        picks,
        duels: [{ pair: ['boho', 'rustic'], winner: 'modern' }],
      }),
    ]
    for (const input of refused) expect(checkAnswers(input)).toBeNull()
  })

  it('refuses anything that is not a whole quiz', () => {
    const { K: _kitchen, ...withoutKitchen } = BOHO.picks
    const refused: unknown[] = [
      { ...BOHO, picks: withoutKitchen },
      { ...BOHO, picks: { ...BOHO.picks, L1: BOHO.picks.L3 } },
      { ...BOHO, palettes: ['warm', 'dark', 'light'] },
      { ...BOHO, palettes: ['warm', 'warm'] },
      { ...BOHO, palettes: ['pink'] },
      { ...BOHO, materials: ['wood', 'metal', 'stone', 'fabric'] },
      { ...BOHO, materials: ['brick'] },
      { ...BOHO, adjustments: { boho: 3 } },
      { ...BOHO, adjustments: { boho: 0 } },
      { ...BOHO, adjustments: { baroque: 1 } },
      { ...BOHO, profile: {} },
    ]
    for (const input of refused) expect(checkAnswers(input)).toBeNull()
  })
})

describe('the colours and materials of the result, version 2', () => {
  it('are only the ones picked, never what the photos suggest', () => {
    const picked = answers({
      picks: picking({ scandinavian: 4, minimal: 4 }),
      palettes: ['light'],
      materials: ['fabric', 'light-wood'],
    })
    const profile = scoreQuiz(picked)
    // The photos do suggest more: it counts in the sort, and is not shown as a choice.
    expect(topMaterials(profile, 3)).toHaveLength(3)
    expect(resultPalettes(picked, profile)).toEqual(['light'])
    expect(resultMaterials(picked, profile)).toEqual(['light-wood', 'fabric'])
  })

  it('are none when none was picked', () => {
    const none = answers({ palettes: [], materials: [] })
    expect(resultPalettes(none, scoreQuiz(none))).toEqual([])
    expect(resultMaterials(none, scoreQuiz(none))).toEqual([])
  })
})

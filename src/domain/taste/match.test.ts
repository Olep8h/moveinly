import { describe, expect, it } from 'vitest'
import { STYLE_IDS } from './styles'
import {
  MATCH_MARGIN,
  NEUTRAL_STYLE,
  TASTE_WEIGHTS,
  matchesStyle,
  productStyleVector,
  profileStyleUnit,
  styleMatchParts,
  stylePart,
  tasteMatch,
} from './match'
import type { ProductTags } from './match'
import type { MaterialId, PaletteId } from './styles'
import type { TasteProfile } from './score'

const profile: TasteProfile = {
  quizVersion: 1,
  styles: {
    scandinavian: 0.2,
    japandi: 1,
    minimal: 0.5,
    'mid-century': 0,
    industrial: 0,
    boho: 0,
    classic: 0,
    rustic: 0.4,
  },
  palettes: { light: 0.8, neutral: 0.5, warm: 0.2, dark: 0, colourful: 0 },
  materials: { 'light-wood': 0.9, fabric: 0.6, metal: 0.1 },
}

const PALETTE_MEAN = 0.3
const MATERIALS_MEAN = (0.9 + 0.6 + 0.1) / 3
const tags = (
  palette: PaletteId | null,
  materials: MaterialId[],
): ProductTags => ({
  style: null,
  secondStyle: null,
  palette,
  materials,
  styleVector: null,
})
/** Today's weights (B6, step 3): the style part 0.15, palette and materials 0.425 each. */
const S = 0.15 * 0.5
const W = 0.425

describe('tasteMatch', () => {
  it('the measured weights: style 0.15, palette and materials 0.425 each', () => {
    expect(TASTE_WEIGHTS).toEqual({
      style: 0.15,
      palette: 0.425,
      materials: 0.425,
    })
  })

  it('without style scores: the neutral style part, palette and materials', () => {
    expect(
      tasteMatch(profile, tags('light', ['light-wood', 'fabric'])),
    ).toBeCloseTo(S + W * 0.8 + W * 0.9)
    expect(tasteMatch(profile, tags('dark', ['metal']))).toBeCloseTo(
      S + W * 0 + W * 0.1,
    )
  })

  it('a style label does not change the score', () => {
    expect(
      tasteMatch(profile, { ...tags('light', []), style: 'japandi' }),
    ).toBe(tasteMatch(profile, tags('light', [])))
  })

  it("no palette gives the mean of the profile's palettes", () => {
    expect(tasteMatch(profile, tags(null, ['fabric']))).toBeCloseTo(
      S + W * PALETTE_MEAN + W * 0.6,
    )
  })

  it('no materials, or only ones the profile never saw, give the mean of its materials', () => {
    expect(tasteMatch(profile, tags('neutral', []))).toBeCloseTo(
      S + W * 0.5 + W * MATERIALS_MEAN,
    )
    expect(tasteMatch(profile, tags('neutral', ['rattan']))).toBeCloseTo(
      S + W * 0.5 + W * MATERIALS_MEAN,
    )
  })

  it('a profile without material numbers gives 0 for that part', () => {
    expect(
      tasteMatch({ ...profile, materials: {} }, tags('light', ['fabric'])),
    ).toBeCloseTo(S + W * 0.8)
  })

  it('an untagged product has a score', () => {
    expect(tasteMatch(profile, tags(null, []))).toBeCloseTo(
      S + W * PALETTE_MEAN + W * MATERIALS_MEAN,
    )
  })
})

describe('matchesStyle (review of 2026-11-30, 2.2)', () => {
  // Neutral: the score of a product with no tags, the profile's means.
  const NEUTRAL = S + W * PALETTE_MEAN + W * MATERIALS_MEAN

  it('marks a product the profile lifts clearly over an untagged one', () => {
    const lifted = tasteMatch(profile, tags('light', ['light-wood']))
    expect(lifted).toBeGreaterThan(NEUTRAL + MATCH_MARGIN)
    expect(matchesStyle(profile, lifted)).toBe(true)
  })

  it('not a product at or near the neutral score, nor one below it', () => {
    expect(matchesStyle(profile, NEUTRAL)).toBe(false)
    expect(matchesStyle(profile, NEUTRAL + MATCH_MARGIN - 0.01)).toBe(false)
    expect(
      matchesStyle(profile, tasteMatch(profile, tags('dark', ['metal']))),
    ).toBe(false)
  })

  it('nothing without a score (no profile)', () => {
    expect(matchesStyle(profile, null)).toBe(false)
  })
})

describe('the style part (B6, step 3)', () => {
  const japandi = STYLE_IDS.map((style) => (style === 'japandi' ? 1 : 0))
  const flat = Object.fromEntries(
    STYLE_IDS.map((style) => [style, 0.4]),
  ) as TasteProfile['styles']

  it("the profile's unit: its styles minus their mean, length 1", () => {
    const unit = profileStyleUnit(profile)
    expect(unit).not.toBeNull()
    expect(Math.hypot(...(unit ?? []))).toBeCloseTo(1, 10)
    expect((unit ?? []).reduce((a, b) => a + b, 0)).toBeCloseTo(0, 10)
    expect(unit?.[STYLE_IDS.indexOf('japandi')]).toBeGreaterThan(0)
  })

  it('a profile of the first quiz, which never asked about modern, keeps its unit (owner, 2026-12-16)', () => {
    const values = STYLE_IDS.map((style) => profile.styles[style])
    const average = values.reduce((a, b) => a + b, 0) / values.length
    const length = Math.hypot(...values.map((value) => value - average))
    const unit = profileStyleUnit(profile) ?? []
    values.forEach((value, index) =>
      expect(unit[index]).toBeCloseTo((value - average) / length, 12),
    )
  })

  it('modern counts half as minimal and half as scandinavian, by how far it is from the mean', () => {
    const modern = profileStyleUnit({
      ...profile,
      styles: { ...flat, modern: 1 },
    })
    const at = (style: (typeof STYLE_IDS)[number]) =>
      modern?.[STYLE_IDS.indexOf(style)] ?? NaN
    expect(at('minimal')).toBeGreaterThan(0)
    expect(at('minimal')).toBeCloseTo(at('scandinavian'), 12)
    for (const other of ['japandi', 'boho', 'classic'] as const)
      expect(at(other)).toBeLessThan(0)
    expect(modern).toHaveLength(STYLE_IDS.length)

    // Not liking it pushes both down.
    const not = profileStyleUnit({
      ...profile,
      styles: { ...flat, modern: 0 },
    })
    expect(not?.[STYLE_IDS.indexOf('minimal')]).toBeLessThan(0)
  })

  it('a profile with no leaning (all 8 styles equal) has no unit and gives the neutral part, not NaN (Review Focus 3)', () => {
    const level = { ...profile, styles: flat }
    expect(profileStyleUnit(level)).toBeNull()
    const vector = productStyleVector(japandi, {
      mean: [0, 0, 0, 0, 0, 0, 0, 0],
      sd: [1, 1, 1, 1, 1, 1, 1, 1],
    })
    const score = tasteMatch(
      level,
      { ...tags('light', []), styleVector: vector },
      2,
    )
    expect(Number.isNaN(score)).toBe(false)
    expect(score).toBeCloseTo(tasteMatch(level, tags('light', []), 2))
    expect(score).toBeCloseTo(S + W * 0.8 + W * MATERIALS_MEAN)
  })

  it('the product vector: per style (x − mean) / sd, then minus its own mean', () => {
    const vector = productStyleVector([1, 0, 0, 0, 0, 0, 0, -1], {
      mean: [0.5, 0, 0, 0, 0, 0, 0, 0],
      sd: [0.25, 1, 1, 1, 1, 1, 1, 0.5],
    })
    // (1 − 0.5) / 0.25 = 2, … , −1 / 0.5 = −2; their mean 0.
    expect(vector).toEqual([2, 0, 0, 0, 0, 0, 0, -2])
    const shifted = productStyleVector([1, 1, 1, 1, 1, 1, 1, 1], {
      mean: [0, 0, 0, 0, 0, 0, 0, 0],
      sd: [1, 1, 1, 1, 1, 1, 1, 1],
    })
    expect(shifted).toEqual([0, 0, 0, 0, 0, 0, 0, 0])
  })

  it('is neutral without a product vector, without a unit, or with a zero vector', () => {
    const unit = profileStyleUnit(profile)
    expect(stylePart(unit, null, 1)).toBe(NEUTRAL_STYLE)
    expect(stylePart(null, japandi, 1)).toBe(NEUTRAL_STYLE)
    expect(stylePart(unit, [0, 0, 0, 0, 0, 0, 0, 0], 1)).toBe(NEUTRAL_STYLE)
    expect(stylePart(unit, japandi, 0)).toBe(NEUTRAL_STYLE)
  })

  it('0.5 + 0.5 · clamp(k · dot, −1, 1)', () => {
    const unit = [1, -1, 0, 0, 0, 0, 0, 0].map((x) => x / Math.SQRT2)
    const vector = [0.2, -0.2, 0, 0, 0, 0, 0, 0]
    // dot = 0.4 / √2
    expect(stylePart(unit, vector, 1)).toBeCloseTo(
      0.5 + 0.5 * (0.4 / Math.SQRT2),
    )
    expect(stylePart(unit, vector, 100)).toBe(1)
    expect(
      stylePart(
        unit,
        vector.map((x) => -x),
        100,
      ),
    ).toBe(0)
  })

  it('a product whose style the profile leans to scores over an equal one without scores', () => {
    const vector = productStyleVector(
      STYLE_IDS.map((style) => (style === 'japandi' ? 0.7 : -0.1)),
      { mean: [0, 0, 0, 0, 0, 0, 0, 0], sd: [1, 1, 1, 1, 1, 1, 1, 1] },
    )
    const scored = tasteMatch(
      profile,
      { ...tags('light', []), styleVector: vector },
      1,
    )
    const plain = tasteMatch(profile, tags('light', []), 1)
    expect(scored).toBeGreaterThan(plain)
    expect(scored - plain).toBeLessThanOrEqual(0.15 * 0.5 + 1e-12)
    // Without k (no statistics yet) the style part is neutral.
    expect(
      tasteMatch(profile, { ...tags('light', []), styleVector: vector }),
    ).toBe(plain)
  })
})

describe('styleMatchParts', () => {
  it('names the palette over the profile’s mean', () => {
    expect(styleMatchParts(profile, tags('light', [])).palette).toBe('light')
    expect(styleMatchParts(profile, tags('neutral', [])).palette).toBe(
      'neutral',
    )
    // 0.2 is under the mean of 0.3.
    expect(styleMatchParts(profile, tags('warm', [])).palette).toBeNull()
    expect(styleMatchParts(profile, tags(null, [])).palette).toBeNull()
  })

  it('names each material over the mean of the profile’s materials, in the product’s order', () => {
    expect(
      styleMatchParts(profile, tags(null, ['metal', 'fabric', 'light-wood']))
        .materials,
    ).toEqual(['fabric', 'light-wood'])
    // A material the profile does not know is not a match.
    expect(styleMatchParts(profile, tags(null, ['stone'])).materials).toEqual(
      [],
    )
    expect(MATERIALS_MEAN).toBeCloseTo(0.5333, 3)
  })
})

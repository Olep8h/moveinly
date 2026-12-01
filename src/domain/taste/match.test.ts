import { describe, expect, it } from 'vitest'
import {
  MATCH_MARGIN,
  matchesStyle,
  styleMatchParts,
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
): ProductTags => ({ style: null, secondStyle: null, palette, materials })

describe('tasteMatch', () => {
  it('palette and materials, half each; the style part is neutral with weight 0', () => {
    expect(
      tasteMatch(profile, tags('light', ['light-wood', 'fabric'])),
    ).toBeCloseTo(0.5 * 0.8 + 0.5 * 0.9)
    expect(tasteMatch(profile, tags('dark', ['metal']))).toBeCloseTo(
      0.5 * 0 + 0.5 * 0.1,
    )
  })

  it('a style label does not change the score', () => {
    expect(
      tasteMatch(profile, { ...tags('light', []), style: 'japandi' }),
    ).toBe(tasteMatch(profile, tags('light', [])))
  })

  it("no palette gives the mean of the profile's palettes", () => {
    expect(tasteMatch(profile, tags(null, ['fabric']))).toBeCloseTo(
      0.5 * PALETTE_MEAN + 0.5 * 0.6,
    )
  })

  it('no materials, or only ones the profile never saw, give the mean of its materials', () => {
    expect(tasteMatch(profile, tags('neutral', []))).toBeCloseTo(
      0.5 * 0.5 + 0.5 * MATERIALS_MEAN,
    )
    expect(tasteMatch(profile, tags('neutral', ['rattan']))).toBeCloseTo(
      0.5 * 0.5 + 0.5 * MATERIALS_MEAN,
    )
  })

  it('a profile without material numbers gives 0 for that part', () => {
    expect(
      tasteMatch({ ...profile, materials: {} }, tags('light', ['fabric'])),
    ).toBeCloseTo(0.5 * 0.8)
  })

  it('an untagged product has a score', () => {
    expect(tasteMatch(profile, tags(null, []))).toBeCloseTo(
      0.5 * PALETTE_MEAN + 0.5 * MATERIALS_MEAN,
    )
  })
})

describe('matchesStyle (review of 2026-11-30, 2.2)', () => {
  // Neutral: the score of a product with no tags, the profile's means.
  const NEUTRAL = 0.5 * PALETTE_MEAN + 0.5 * MATERIALS_MEAN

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

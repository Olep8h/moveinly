import { describe, expect, it } from 'vitest'
import { tasteMatch } from './match'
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

describe('tasteMatch', () => {
  it('a Japandi product for a Japandi profile scores high', () => {
    expect(
      tasteMatch(profile, {
        style: 'japandi',
        secondStyle: null,
        palette: 'light',
        materials: ['light-wood', 'fabric'],
      }),
    ).toBeCloseTo(0.6 * 1 + 0.2 * 0.8 + 0.2 * 0.9)
    expect(
      tasteMatch(profile, {
        style: 'industrial',
        secondStyle: null,
        palette: 'dark',
        materials: ['metal'],
      }),
    ).toBeCloseTo(0.2 * 0.1)
  })

  it('a second style counts half, and the style part stays at most 1', () => {
    expect(
      tasteMatch(profile, {
        style: 'minimal',
        secondStyle: 'rustic',
        palette: null,
        materials: [],
      }),
    ).toBeCloseTo(0.6 * (0.5 + 0.2))
    expect(
      tasteMatch(profile, {
        style: 'japandi',
        secondStyle: 'minimal',
        palette: null,
        materials: [],
      }),
    ).toBeCloseTo(0.6)
  })

  it('untagged is null', () => {
    expect(
      tasteMatch(profile, {
        style: null,
        secondStyle: null,
        palette: 'light',
        materials: [],
      }),
    ).toBeNull()
  })

  it('no materials, or ones the profile never saw, give 0 for that part', () => {
    expect(
      tasteMatch(profile, {
        style: 'boho',
        secondStyle: null,
        palette: null,
        materials: ['rattan'],
      }),
    ).toBe(0)
  })
})

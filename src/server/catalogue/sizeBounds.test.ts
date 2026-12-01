import { describe, expect, it } from 'vitest'
import { CATALOGUE_KINDS } from '#/domain'
import { SIZE_BOUNDS, withinBounds } from './sizeBounds'
import type { CatalogueSizes } from './productSizes'

const sizes = (
  width: number | null,
  depth: number | null,
  height: number | null,
): CatalogueSizes => ({
  width,
  depth,
  height,
  sources: {
    ...(width === null ? {} : { width: 'feed' as const }),
    ...(depth === null ? {} : { depth: 'feed' as const }),
    ...(height === null ? {} : { height: 'feed' as const }),
  },
})

describe('withinBounds (owner, 2026-11-30)', () => {
  it("Kondela's corner sofas written 20-34 cm wide lose that side, and say so", () => {
    // "Univerzální sedací souprava, světle šedá, TOSCANIA": 210 x 1130 x 410 in the database.
    expect(withinBounds('sofa_corner', sizes(210, 1130, 410))).toEqual({
      sizes: sizes(null, 1130, 410),
      outOfBounds: true,
    })
    // "Univerzální sedací souprava, béžová, LIMON ROH": 200 x 1000 x 570.
    expect(withinBounds('sofa_corner', sizes(200, 1000, 570)).sizes.width).toBe(
      null,
    )
  })

  it('a sane product keeps every side', () => {
    expect(withinBounds('sofa', sizes(2180, 920, 840))).toEqual({
      sizes: sizes(2180, 920, 840),
      outOfBounds: false,
    })
    // A bunk bed is tall, a rug is flat, a mirror is thin: all in their bounds.
    expect(withinBounds('bed_single', sizes(970, 2060, 1600)).outOfBounds).toBe(
      false,
    )
    expect(withinBounds('rug', sizes(1600, 2300, 10)).outOfBounds).toBe(false)
    expect(withinBounds('mirror', sizes(600, 30, 1600)).outOfBounds).toBe(false)
  })

  it('every side is checked, and unknown sides stay unknown', () => {
    expect(withinBounds('table', sizes(1600, 900, 7500))).toEqual({
      sizes: sizes(1600, 900, null),
      outOfBounds: true,
    })
    expect(withinBounds('sofa', sizes(null, null, null))).toEqual({
      sizes: sizes(null, null, null),
      outOfBounds: false,
    })
  })

  it('every catalogue kind has bounds, and each bound is a sane range in mm', () => {
    for (const kind of CATALOGUE_KINDS) {
      const bounds = SIZE_BOUNDS[kind]
      for (const side of ['width', 'depth', 'height'] as const) {
        const [min, max] = bounds[side]
        expect(min).toBeGreaterThan(0)
        expect(max).toBeGreaterThan(min)
        expect(max).toBeLessThanOrEqual(8000)
      }
    }
  })
})

import { describe, expect, it } from 'vitest'
import { CATALOGUE_KINDS } from '#/domain'
import { PRIMARY_KINDS, kindGlyph, kindLabel, tileKinds } from './kindTiles'

describe('the kind tiles', () => {
  it('shows the usual kinds first, the rest when asked for', () => {
    expect(tileKinds('sofa', false)).toEqual(PRIMARY_KINDS)
    const all = tileKinds('sofa', true)
    expect(all.slice(0, PRIMARY_KINDS.length)).toEqual(PRIMARY_KINDS)
    expect([...all].sort()).toEqual([...CATALOGUE_KINDS].sort())
  })

  it('a chosen kind that is not a usual one shows every kind', () => {
    expect(tileKinds('rug', false)).toContain('rug')
    expect(tileKinds('rug', false)).toHaveLength(CATALOGUE_KINDS.length)
  })

  it('names each kind as the furniture list does', () => {
    expect(kindLabel('bed')).toBe('Double bed')
    for (const kind of CATALOGUE_KINDS) expect(kindLabel(kind)).not.toBe('')
  })

  it("draws a kind's footprint in proportion, within its box", () => {
    const sofa = kindGlyph('sofa')
    expect(sofa.width).toBeGreaterThan(sofa.height)
    for (const kind of CATALOGUE_KINDS) {
      const glyph = kindGlyph(kind)
      expect(glyph.width).toBeLessThanOrEqual(36)
      expect(glyph.height).toBeLessThanOrEqual(20)
      expect(Math.min(glyph.width, glyph.height)).toBeGreaterThanOrEqual(4)
    }
  })
})

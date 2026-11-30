import { describe, expect, it } from 'vitest'
import { sizeText } from './cardText'

describe('sizeText', () => {
  it('writes the sides in cm, a side the shop does not state as a dash', () => {
    expect(sizeText({ width: 2180, depth: 920, height: 840 })).toBe(
      '218 × 92 × 84 cm',
    )
    expect(sizeText({ width: 2180, depth: null, height: 840 })).toBe(
      '218 × — × 84 cm',
    )
  })

  it('says "Size not stated" when the shop states no side (review of 2026-11-30, 2.5)', () => {
    expect(sizeText({ width: null, depth: null, height: null })).toBe(
      'Size not stated',
    )
    expect(sizeText({ width: 0, depth: 0, height: 0 })).toBe('Size not stated')
  })
})

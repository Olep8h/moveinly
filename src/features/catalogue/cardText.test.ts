import { describe, expect, it } from 'vitest'
import { detailsText, sizeText } from './cardText'
import type { CatalogueCardView } from './remote'

const card: CatalogueCardView = {
  id: 'bonami-cz:jurien',
  name: 'Jurien',
  shop: 'bonami-cz',
  url: 'https://www.bonami.cz/p/jurien',
  affiliateUrl: 'https://www.bonami.cz/p/jurien',
  imageUrl: null,
  price: 1000000,
  oldPrice: null,
  currency: 'CZK',
  available: true,
  kind: 'table',
  width: 1600,
  depth: 900,
  height: 750,
  unknownSides: [],
  tier: null,
  variantCount: 1,
  matchesStyle: false,
  score: null,
  seats: null,
  seatsSource: null,
  mattressWidth: null,
  palette: null,
  materials: [],
}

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

describe('detailsText', () => {
  it('seats after the size: from the shop as they are, worked out with "≈"', () => {
    expect(detailsText({ ...card, seats: 6, seatsSource: 'feed' })).toBe(
      'Bonami · 160 × 90 × 75 cm · Seats: 6',
    )
    expect(detailsText({ ...card, seats: 6, seatsSource: 'size' })).toBe(
      'Bonami · 160 × 90 × 75 cm · Seats: ≈ 6',
    )
  })

  it("a bed's mattress after the size", () => {
    expect(
      detailsText({
        ...card,
        kind: 'bed',
        width: 1660,
        depth: 2100,
        mattressWidth: 1600,
        variantCount: 3,
      }),
    ).toBe('Bonami · 166 × 210 × 75 cm · Mattress 160 cm · Variants: 3')
  })

  it('nothing more without them', () => {
    expect(detailsText(card)).toBe('Bonami · 160 × 90 × 75 cm')
  })
})

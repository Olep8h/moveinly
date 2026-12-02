import { describe, expect, it } from 'vitest'
import { ghostSizeOf, productInputOf } from './cardProduct'
import type { CatalogueCardView } from './remote'

const card: CatalogueCardView = {
  id: 'arlo',
  name: 'Arlo 3-seat sofa',
  shop: 'bonami-cz',
  url: 'https://www.bonami.cz/p/arlo',
  affiliateUrl: 'https://partner.example/?url=arlo',
  imageUrl: 'https://cdn.bonami.cz/arlo.jpg',
  price: 1899000,
  oldPrice: 2199000,
  currency: 'CZK',
  available: true,
  kind: 'sofa',
  width: 2180,
  depth: 920,
  height: 840,
  unknownSides: [],
  tier: 1,
  variantCount: 1,
  matchesStyle: false,
  score: null,
  seats: null,
  seatsSource: null,
  mattressWidth: null,
  palette: null,
  materials: [],
}

describe('productInputOf', () => {
  it("keeps the shop's own address, never the partner link", () => {
    expect(productInputOf(card)).toEqual({
      name: 'Arlo 3-seat sofa',
      url: 'https://www.bonami.cz/p/arlo',
      store: 'Bonami',
      price: 1899000,
      currency: 'CZK',
      imageUrl: 'https://cdn.bonami.cz/arlo.jpg',
      width: 2180,
      depth: 920,
      height: 840,
    })
  })

  it('leaves out what the plan cannot hold: no side, a zero side, a plain-http image', () => {
    const input = productInputOf({
      ...card,
      width: 0,
      depth: null,
      imageUrl: 'http://cdn.example/a.jpg',
    })
    expect(input).not.toHaveProperty('width')
    expect(input).not.toHaveProperty('depth')
    expect(input).not.toHaveProperty('imageUrl')
    expect(input.height).toBe(840)
  })
})

describe('productInputOf: how the product looks', () => {
  it('keeps the palette and materials for the 3D view, a material once', () => {
    expect(
      productInputOf({
        ...card,
        palette: 'dark',
        materials: ['leather', 'metal', 'leather'],
      }),
    ).toMatchObject({ palette: 'dark', materials: ['leather', 'metal'] })
  })

  it('leaves them out when the catalogue does not know them', () => {
    const input = productInputOf(card)
    expect(input).not.toHaveProperty('palette')
    expect(input).not.toHaveProperty('materials')
  })
})

describe('ghostSizeOf', () => {
  it("the card's sides, the stand-in's for a side not stated", () => {
    expect(
      ghostSizeOf(
        { ...card, depth: null },
        { width: 2000, depth: 900, height: 800 },
      ),
    ).toEqual({ width: 2180, depth: 900, height: 840 })
  })
})

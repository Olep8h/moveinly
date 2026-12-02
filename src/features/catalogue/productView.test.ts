import { describe, expect, it } from 'vitest'
import { styleMatchText, variantLabel } from './productView'
import type { VariantView } from './productRemote'

const variant = (over: Partial<VariantView>): VariantView => ({
  id: 'bonami-cz:arlo',
  name: 'Arlo 3-seat sofa',
  shop: 'bonami-cz',
  url: 'https://www.bonami.cz/p/arlo',
  imageUrl: null,
  price: 1899000,
  oldPrice: null,
  currency: 'CZK',
  available: true,
  kind: 'sofa',
  width: 2180,
  depth: 920,
  height: 840,
  unknownSides: [],
  tier: null,
  variantCount: 2,
  seats: null,
  seatsSource: null,
  mattressWidth: null,
  palette: null,
  materials: [],
  affiliateUrl: 'https://www.bonami.cz/p/arlo',
  matchesStyle: false,
  score: null,
  colour: null,
  ...over,
})

describe('variantLabel', () => {
  it('names a colour variant by its colour', () => {
    const grey = variant({ colour: 'šedá' })
    const blue = variant({ id: 'bonami-cz:arlo-blue', colour: 'modrá' })
    expect(variantLabel(grey, [grey, blue])).toBe('šedá')
    expect(variantLabel(blue, [grey, blue])).toBe('modrá')
  })

  it('names a size variant by its size when the colours are the same', () => {
    const small = variant({ colour: 'šedá', width: 1800 })
    const large = variant({ id: 'bonami-cz:arlo-l', colour: 'šedá' })
    expect(variantLabel(small, [small, large])).toBe('180 × 92 × 84 cm')
    expect(variantLabel(large, [small, large])).toBe('218 × 92 × 84 cm')
  })

  it('falls back to the name when nothing else tells them apart', () => {
    const one = variant({ name: 'Arlo, left' })
    const two = variant({ id: 'bonami-cz:arlo-r', name: 'Arlo, right' })
    expect(variantLabel(one, [one, two])).toBe('Arlo, left')
  })

  it('uses the name for a variant without a colour among coloured ones', () => {
    const grey = variant({ colour: 'šedá' })
    const plain = variant({ id: 'bonami-cz:arlo-x', name: 'Arlo X' })
    expect(variantLabel(plain, [grey, plain])).toBe('Arlo X')
  })
})

describe('styleMatchText', () => {
  it('says what matched: the palette, then the materials', () => {
    expect(
      styleMatchText({ palette: 'warm', materials: ['wood', 'fabric'] }),
    ).toBe('Matches your style · Warm, wood, fabric')
  })

  it('is the plain mark when nothing is named', () => {
    expect(styleMatchText({ palette: null, materials: [] })).toBe(
      'Matches your style',
    )
  })
})

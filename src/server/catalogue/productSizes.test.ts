import { describe, expect, it } from 'vitest'
import { CATALOGUE } from '#/features/editor/items/catalogue'
import {
  LONG_SIDE,
  mergeSizes,
  missingSides,
  neededSides,
} from './productSizes'
import type { FeedProduct } from './types'

const product = (
  fields: FeedProduct['fields'],
  description = '',
): FeedProduct => ({
  shopProductId: '1',
  groupId: null,
  name: 'A thing',
  url: 'https://shop.test/1',
  imageUrl: null,
  price: 100,
  oldPrice: null,
  currency: 'CZK',
  orderable: true,
  deliveryDays: null,
  category: '',
  description,
  colour: null,
  materials: [],
  fields,
  images: [],
  params: [],
})

describe('mergeSizes', () => {
  it('a Bonami sofa: width and height from the feed, depth from the page', () => {
    expect(
      mergeSizes('sofa', product({ width: 1740, height: 750 }), { depth: 870 }),
    ).toEqual({
      width: 1740,
      depth: 870,
      height: 750,
      sources: { width: 'feed', depth: 'page', height: 'feed' },
    })
  })

  it('the page fills only missing sides, and the text only what both left', () => {
    expect(
      mergeSizes(
        'sofa',
        product({ width: 1740 }, 'Rozměry (ŠxHxV): 200x95x80 cm'),
        { width: 9999, depth: 870 },
      ),
    ).toEqual({
      width: 1740,
      depth: 870,
      height: 800,
      sources: { width: 'feed', depth: 'page', height: 'text' },
    })
  })

  it('a bed 186 × 213 becomes width 1860, depth 2130, and the same when the shop swapped them', () => {
    const expected = {
      width: 1860,
      depth: 2130,
      height: 950,
      sources: { width: 'feed', depth: 'feed', height: 'feed' },
    }
    expect(
      mergeSizes(
        'bed',
        product({ width: 1860, height: 950, length: 2130 }),
        null,
      ),
    ).toEqual(expected)
    expect(
      mergeSizes(
        'bed',
        product({ width: 2130, height: 950, length: 1860 }),
        null,
      ),
    ).toEqual(expected)
  })

  it('a table 100 × 220 becomes width 2200, depth 1000', () => {
    expect(
      mergeSizes(
        'table',
        product({ width: 1000, height: 740, length: 2200 }),
        null,
      ),
    ).toMatchObject({ width: 2200, depth: 1000 })
  })

  it('a round thing is as deep as it is wide', () => {
    expect(
      mergeSizes('table_round', product({ height: 760, length: 1100 }), null),
    ).toMatchObject({ width: 1100, depth: 1100, height: 760 })
  })

  it('a hanging light needs only its height, and is not taken for round', () => {
    expect(neededSides('pendant_lamp')).toEqual(['height'])
    const bar = mergeSizes(
      'pendant_lamp',
      product({ width: 1200, height: 900 }),
      null,
    )
    expect(bar).toMatchObject({ width: 1200, depth: null, height: 900 })
    expect(missingSides('pendant_lamp', bar)).toEqual([])
  })

  it('a table or a desk with one floor side known keeps neither', () => {
    // Is 60 cm its long side or its short one? Nobody says.
    expect(
      mergeSizes('desk', product({ width: 600, height: 750 }), null),
    ).toEqual({
      width: null,
      depth: null,
      height: 750,
      sources: { height: 'feed' },
    })
  })

  it("the page's length gives a table its other side", () => {
    expect(
      mergeSizes('table', product({ width: 900, height: 750 }), {
        length: 1800,
      }),
    ).toMatchObject({
      width: 1800,
      depth: 900,
      sources: { width: 'page', depth: 'feed' },
    })
  })

  it('length is ignored for a sofa', () => {
    expect(
      mergeSizes('sofa', product({ width: 2000, length: 900 }), null).depth,
    ).toBeNull()
  })

  it("Kondela's sizes come from the text", () => {
    expect(
      mergeSizes(
        'armchair',
        product({}, 'Rozměry (ŠxHxV): 95x100x81 cm'),
        null,
      ),
    ).toEqual({
      width: 950,
      depth: 1000,
      height: 810,
      sources: { width: 'text', depth: 'text', height: 'text' },
    })
  })
})

describe('missingSides', () => {
  it('names the needed sides nobody gave', () => {
    expect(neededSides('sofa')).toEqual(['width', 'depth', 'height'])
    expect(
      missingSides(
        'sofa',
        mergeSizes('sofa', product({ width: 1740, height: 750 }), null),
      ),
    ).toEqual(['depth'])
    expect(missingSides('sofa', mergeSizes('sofa', product({}), null))).toEqual(
      ['width', 'depth', 'height'],
    )
  })
})

describe('LONG_SIDE', () => {
  it('agrees with the presets of the editor catalogue', () => {
    for (const [kind, side] of Object.entries(LONG_SIDE)) {
      const entry = CATALOGUE.find((item) => item.kind === kind)
      if (!entry || !side) throw new Error(`no ${kind}`)
      const other = side === 'width' ? 'depth' : 'width'
      expect(entry[side]).toBeGreaterThanOrEqual(entry[other])
    }
  })
})

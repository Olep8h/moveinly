import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createItem, createRectRoom } from '#/domain'
import type { Item, PlaceLimits, PlanDocument, RoomPlace } from '#/domain'
import type { CatalogueCardView } from '#/features/catalogue/remote'
import {
  MAX_PLACES,
  candidateRequests,
  nextCeiling,
  proposalPlaceOf,
  splitPlaces,
} from './roomCandidates'

const place = (
  itemId: string,
  kind: string,
  weight: RoomPlace['weight'],
  role: RoomPlace['role'] = 'place',
): RoomPlace => ({ itemId, kind, role, weight })

describe('which places get candidates', () => {
  it('asks for at most 12 places, the heaviest first, and names the rest', () => {
    const places = [
      ...Array.from({ length: 6 }, (_, index) =>
        place(`sofa${index}`, 'sofa', 3),
      ),
      place('lamp', 'floor_lamp', 1),
      ...Array.from({ length: 6 }, (_, index) =>
        place(`chair${index}`, 'chair', 2),
      ),
      place('chosen', 'sofa', 3, 'chosen'),
      place('locked', 'sofa', 3, 'locked'),
    ]
    const { fetched, tooMany } = splitPlaces(places)
    expect(MAX_PLACES).toBe(12)
    expect(fetched).toHaveLength(12)
    expect(fetched.every((entry) => entry.role === 'place')).toBe(true)
    expect(tooMany).toEqual(['lamp'])
  })
})

describe('the requests for the places', () => {
  const places = [place('sofa', 'sofa', 3), place('chair', 'chair', 2)]
  const limits = new Map<string, PlaceLimits>([
    ['sofa', { maxWidth: 2400, maxDepth: 1000, maxHeight: 2600 }],
    ['chair', { maxWidth: 600 }],
  ])

  it('asks by taste and by price, each with the place and the budget as the top price', () => {
    const requests = candidateRequests(places, limits, 3000000, 'cz', true)
    expect(requests).toEqual([
      {
        itemId: 'sofa',
        body: {
          kinds: ['sofa', 'sofa_bed'],
          sort: 'taste',
          place: { maxWidth: 2400, maxDepth: 1000, maxHeight: 2600 },
          maxPrice: 3000000,
          inStock: true,
          market: 'cz',
        },
      },
      {
        itemId: 'sofa',
        body: {
          kinds: ['sofa', 'sofa_bed'],
          sort: 'price-asc',
          place: { maxWidth: 2400, maxDepth: 1000, maxHeight: 2600 },
          maxPrice: 3000000,
          inStock: true,
          market: 'cz',
        },
      },
      {
        itemId: 'chair',
        body: {
          kinds: ['chair'],
          sort: 'taste',
          place: { maxWidth: 600 },
          maxPrice: 3000000,
          inStock: true,
          market: 'cz',
        },
      },
      {
        itemId: 'chair',
        body: {
          kinds: ['chair'],
          sort: 'price-asc',
          place: { maxWidth: 600 },
          maxPrice: 3000000,
          inStock: true,
          market: 'cz',
        },
      },
    ])
  })

  it('asks only by price without a taste profile, and without a top price before a budget', () => {
    const requests = candidateRequests(places, new Map(), null, 'sk', false)
    expect(requests.map((entry) => [entry.itemId, entry.body])).toEqual([
      [
        'sofa',
        {
          kinds: ['sofa', 'sofa_bed'],
          sort: 'price-asc',
          inStock: true,
          market: 'sk',
        },
      ],
      [
        'chair',
        { kinds: ['chair'], sort: 'price-asc', inStock: true, market: 'sk' },
      ],
    ])
  })
})

describe('the top price the candidates were asked with', () => {
  it('starts at the budget rounded up to 10 000 Kč or 400 EUR', () => {
    expect(nextCeiling(3000000, 'CZK', undefined)).toBe(3000000)
    expect(nextCeiling(3050000, 'CZK', undefined)).toBe(4000000)
    expect(nextCeiling(50000, 'EUR', undefined)).toBe(80000)
  })

  it('stays when the budget goes down or moves a little, and grows past it', () => {
    expect(nextCeiling(2000000, 'CZK', 4000000)).toBe(4000000)
    expect(nextCeiling(4000000, 'CZK', 4000000)).toBe(4000000)
    expect(nextCeiling(4000100, 'CZK', 4000000)).toBe(5000000)
  })

  it('has no top before a budget, and keeps none once asked without one', () => {
    expect(nextCeiling(null, 'CZK', undefined)).toBeNull()
    expect(nextCeiling(3000000, 'CZK', null)).toBeNull()
    expect(nextCeiling(null, 'CZK', 3000000)).toBe(3000000)
  })
})

// A 3 x 3 m room with a 2000 mm sofa against the top wall: a product up to 3000 mm wide fits.
const room = createRectRoom({ x: 0, y: 0, width: 3000, depth: 3000 })
const sofa: Item = createItem({
  kind: 'sofa',
  name: 'Sofa',
  x: 1500,
  y: 450,
  width: 2000,
  depth: 900,
  height: 800,
  color: '#fbc1b8',
})
const plan: PlanDocument = {
  ...createEmptyPlan(),
  rooms: [room],
  items: [sofa],
}

const card = (
  id: string,
  sides: Partial<Pick<CatalogueCardView, 'width' | 'depth' | 'height'>>,
  price = 1000000,
  score: number | null = 0.7,
): CatalogueCardView => ({
  id,
  name: `Product ${id}`,
  shop: 'bonami-cz',
  url: `https://example.com/${id}`,
  affiliateUrl: `https://example.com/${id}?a=1`,
  imageUrl: null,
  price,
  oldPrice: null,
  currency: 'CZK',
  available: true,
  kind: 'sofa',
  width: 2000,
  depth: 900,
  height: 800,
  ...sides,
  unknownSides: [],
  tier: 1,
  variantCount: 1,
  matchesStyle: false,
  score,
  seats: null,
  seatsSource: null,
  mattressWidth: null,
  palette: null,
  materials: [],
})

describe('a place with its candidates', () => {
  const sofaPlace = place(sofa.id, 'sofa', 3)
  const fits = card('fits', { width: 2200 })
  const tooWide = card('wide', { width: 3500 })
  const noDepth = card('nodepth', { depth: null })

  it('drops what does not fit and, unless asked, what states no size', () => {
    const result = proposalPlaceOf(
      plan,
      sofaPlace,
      [fits, tooWide, noDepth],
      false,
    )
    expect(result).toEqual({
      itemId: sofa.id,
      weight: 3,
      candidates: [
        {
          id: 'fits',
          price: 1000000,
          score: 0.7,
          status: 'fits',
          box: { width: 2200, depth: 900, height: 800 },
        },
      ],
    })
  })

  it("keeps a card the shop gives no depth for with the switch, with the stand-in's own depth", () => {
    const result = proposalPlaceOf(plan, sofaPlace, [fits, noDepth], true)
    expect(
      result.candidates.map((entry) => [entry.id, entry.status, entry.box]),
    ).toEqual([
      ['fits', 'fits', { width: 2200, depth: 900, height: 800 }],
      ['nodepth', 'unknown', { width: 2000, depth: 900, height: 800 }],
    ])
  })

  it('takes a card that came in both sorts once', () => {
    const result = proposalPlaceOf(
      plan,
      sofaPlace,
      [fits, fits, { ...fits }],
      false,
    )
    expect(result.candidates.map((entry) => entry.id)).toEqual(['fits'])
  })

  it('keeps the pin, even one that no longer fits, so the set can say so', () => {
    const result = proposalPlaceOf(
      plan,
      sofaPlace,
      [fits, tooWide],
      false,
      'wide',
    )
    expect(result.pinned).toBe('wide')
    expect(result.candidates.map((entry) => entry.id)).toEqual(['fits', 'wide'])
  })

  it('drops a pin that is not among the cards any more', () => {
    const result = proposalPlaceOf(plan, sofaPlace, [fits], false, 'gone')
    expect(result.pinned).toBeUndefined()
  })
})

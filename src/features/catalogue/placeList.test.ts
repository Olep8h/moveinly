import { describe, expect, it } from 'vitest'
import type { FitStatus } from '#/domain'
import { placeList } from './placeList'
import type { CatalogueCardView } from './remote'

const card = (id: string): CatalogueCardView => ({
  id,
  name: `Product ${id}`,
  shop: 'bonami-cz',
  url: `https://example.com/${id}`,
  affiliateUrl: `https://example.com/${id}?a=1`,
  imageUrl: null,
  price: 1000,
  oldPrice: null,
  currency: 'CZK',
  available: true,
  kind: 'sofa',
  width: 2000,
  depth: 900,
  height: 800,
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
})

// What the browser says of each card, by its id's first letter.
const LETTER: Record<string, FitStatus> = {
  f: 'fits',
  s: 'snug',
  u: 'unknown',
  n: 'no',
}
const statusOf = (entry: CatalogueCardView) => ({ status: LETTER[entry.id[0]] })
const ids = (cards: CatalogueCardView[]) => cards.map((entry) => entry.id)

describe('placeList', () => {
  it("fits, snug, unknown, each in the server's order across pages", () => {
    const list = placeList(
      [
        [card('u1'), card('f1'), card('s1'), card('f2')],
        [card('f3'), card('u2'), card('s2')],
      ],
      statusOf,
    )
    expect(
      list.groups.map((group) => [group.status, ids(group.cards)]),
    ).toEqual([
      ['fits', ['f1', 'f2', 'f3']],
      ['snug', ['s1', 's2']],
      ['unknown', ['u1', 'u2']],
    ])
    expect(list.notFitting).toEqual([])
  })

  it('a card the browser judges not to fit goes to the not-fitting list, in order', () => {
    const list = placeList(
      [
        [card('f1'), card('n1')],
        [card('n2'), card('s1')],
      ],
      statusOf,
    )
    expect(list.groups.map((group) => group.status)).toEqual(['fits', 'snug'])
    expect(ids(list.notFitting)).toEqual(['n1', 'n2'])
  })

  it('no pages, no groups', () => {
    expect(placeList([], statusOf)).toEqual({ groups: [], notFitting: [] })
  })
})

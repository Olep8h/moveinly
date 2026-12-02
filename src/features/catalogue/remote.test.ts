import { afterEach, describe, expect, it, vi } from 'vitest'
import { CatalogueUnavailable, cardSchema, searchCatalogue } from './remote'

const body = { kinds: ['sofa'], sort: 'fit' as const, inStock: true }

const answer = (status: number, json: unknown) =>
  vi.fn(() => Promise.resolve(Response.json(json, { status })))

afterEach(() => vi.unstubAllGlobals())

/** A card as the server sends it. */
const CARD = {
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
  height: null,
  unknownSides: ['height'],
  tier: 2,
  variantCount: 1,
  affiliateUrl: 'https://ehub.cz/c?url=x',
  matchesStyle: false,
}

describe('cardSchema', () => {
  it('a card without seats or a mattress width (an older answer) parses with nulls', () => {
    expect(cardSchema.parse(CARD)).toMatchObject({
      seats: null,
      seatsSource: null,
      mattressWidth: null,
    })
  })

  it("takes the product's palette and materials; without them, or with a tag it does not know, it keeps the card", () => {
    expect(cardSchema.parse(CARD)).toMatchObject({
      palette: null,
      materials: [],
    })
    expect(
      cardSchema.parse({ ...CARD, palette: 'warm', materials: ['wood'] }),
    ).toMatchObject({ palette: 'warm', materials: ['wood'] })
    expect(
      cardSchema.parse({ ...CARD, palette: 'pink', materials: ['velvet'] }),
    ).toMatchObject({ id: CARD.id, palette: null, materials: [] })
  })

  it('takes seats and the mattress width when given', () => {
    expect(
      cardSchema.parse({
        ...CARD,
        seats: 6,
        seatsSource: 'size',
        mattressWidth: 1600,
      }),
    ).toMatchObject({ seats: 6, seatsSource: 'size', mattressWidth: 1600 })
    expect(
      cardSchema.safeParse({ ...CARD, seatsSource: 'guess' }).success,
    ).toBe(false)
  })
})

describe('cardSchema: the taste number', () => {
  it('reads a card without a score as null, and keeps a score from 0 to 1', () => {
    expect(cardSchema.parse(CARD).score).toBeNull()
    expect(cardSchema.parse({ ...CARD, score: 0.84 }).score).toBe(0.84)
    expect(cardSchema.parse({ ...CARD, score: null }).score).toBeNull()
  })

  it('refuses a score out of 0 to 1', () => {
    expect(cardSchema.safeParse({ ...CARD, score: 1.5 }).success).toBe(false)
    expect(cardSchema.safeParse({ ...CARD, score: -0.1 }).success).toBe(false)
  })
})

describe('searchCatalogue', () => {
  it('names the account and returns the page', async () => {
    const fetchMock = answer(200, {
      status: 'ok',
      market: 'cz',
      results: [CARD],
      nextCursor: null,
    })
    vi.stubGlobal('fetch', fetchMock)
    const page = await searchCatalogue('user-1', body)
    expect(page).toEqual({
      market: 'cz',
      results: [
        {
          ...CARD,
          score: null,
          seats: null,
          seatsSource: null,
          mattressWidth: null,
          palette: null,
          materials: [],
        },
      ],
      nextCursor: null,
    })
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ]
    expect(url).toBe('/api/catalogue')
    expect(init.method).toBe('POST')
    expect(new Headers(init.headers).get('x-owner-id')).toBe('user-1')
    expect(JSON.parse(String(init.body))).toEqual(body)
  })

  it.each([
    [401, 'signed-out'],
    [409, 'other-user'],
    [429, 'too-many'],
    [400, 'invalid'],
    [413, 'invalid'],
    [503, 'unavailable'],
    [500, 'unavailable'],
  ])('rejects a %i as %s', async (status, reason) => {
    vi.stubGlobal('fetch', answer(status, { status: 'x' }))
    const error: unknown = await searchCatalogue('user-1', body).catch(
      (caught: unknown) => caught,
    )
    expect(error).toBeInstanceOf(CatalogueUnavailable)
    expect((error as CatalogueUnavailable).reason).toBe(reason)
  })

  it('rejects as unavailable when the network fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('offline'))),
    )
    await expect(searchCatalogue('user-1', body)).rejects.toMatchObject({
      reason: 'unavailable',
    })
  })

  it('checks every card at the boundary (review of 2026-11-30): one that does not parse is left out', async () => {
    vi.stubGlobal(
      'fetch',
      answer(200, {
        status: 'ok',
        market: 'cz',
        results: [
          CARD,
          { ...CARD, id: 'x:price', price: '18 990' },
          { ...CARD, id: 'x:shop', shop: 'ikea' },
          { ...CARD, id: 'x:sides', unknownSides: ['length'] },
          { name: 'no id' },
          null,
        ],
        nextCursor: 'c2',
      }),
    )
    const page = await searchCatalogue('user-1', body)
    expect(page.results.map((card) => card.id)).toEqual(['bonami-cz:arlo'])
    expect(page.nextCursor).toBe('c2')
  })

  it('takes nothing it does not know about a card', async () => {
    vi.stubGlobal(
      'fetch',
      answer(200, {
        status: 'ok',
        market: 'cz',
        results: [{ ...CARD, score: 0.9, tags: {}, styles: ['scandinavian'] }],
        nextCursor: null,
      }),
    )
    const [card] = (await searchCatalogue('user-1', body)).results
    expect(card).toEqual({
      ...CARD,
      score: 0.9,
      seats: null,
      seatsSource: null,
      mattressWidth: null,
      palette: null,
      materials: [],
    })
  })
})

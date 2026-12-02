import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchCatalogueProduct } from './productRemote'
import { CatalogueUnavailable } from './remote'

const answer = (status: number, json: unknown) =>
  vi.fn(() => Promise.resolve(Response.json(json, { status })))

afterEach(() => vi.unstubAllGlobals())

const CARD = {
  id: 'bonami-cz:arlo',
  name: 'Arlo 3-seat sofa',
  shop: 'bonami-cz',
  url: 'https://www.bonami.cz/p/arlo',
  imageUrl: 'https://img.bonami.cz/arlo.jpg',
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
  seats: 3,
  seatsSource: 'size',
  mattressWidth: null,
  affiliateUrl: 'https://ehub.cz/c?url=x',
  matchesStyle: true,
  palette: 'light',
  materials: ['fabric'],
  colour: 'šedá',
}
const PRODUCT = {
  ...CARD,
  images: [
    'https://img.bonami.cz/arlo.jpg',
    'https://img.bonami.cz/arlo-2.jpg',
  ],
  description: 'A sofa.',
  params: [['Barva', 'šedá']],
  tags: {
    style: null,
    secondStyle: null,
    palette: 'light',
    materials: ['fabric'],
  },
  styleMatch: { palette: 'light', materials: ['fabric'] },
}
const VARIANT = { ...CARD, id: 'bonami-cz:arlo-blue', colour: 'modrá' }
const OK = { status: 'ok', product: PRODUCT, variants: [CARD, VARIANT] }

describe('fetchCatalogueProduct', () => {
  it('asks for the product of the account and returns it with its variants', async () => {
    const fetchMock = answer(200, OK)
    vi.stubGlobal('fetch', fetchMock)
    const view = await fetchCatalogueProduct('user-1', 'bonami-cz:arlo/1 2')
    // The product view's answer carries no taste number: it reads as none.
    expect(view.product).toEqual({ ...PRODUCT, score: null })
    expect(view.variants.map((variant) => variant.id)).toEqual([
      'bonami-cz:arlo',
      'bonami-cz:arlo-blue',
    ])
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ]
    expect(url).toBe('/api/catalogue/product?id=bonami-cz%3Aarlo%2F1%202')
    expect(new Headers(init.headers).get('x-owner-id')).toBe('user-1')
  })

  it('an answer that does not parse whole is refused: an http image, too many, a long description', async () => {
    for (const product of [
      { ...PRODUCT, images: ['http://img.bonami.cz/arlo.jpg'] },
      {
        ...PRODUCT,
        images: Array.from({ length: 9 }, (_, i) => `https://i/${i}`),
      },
      { ...PRODUCT, description: 'x'.repeat(2001) },
      { ...PRODUCT, params: [['a', 'x'.repeat(201)]] },
      { ...PRODUCT, tags: { ...PRODUCT.tags, palette: 'pink' } },
    ]) {
      vi.stubGlobal('fetch', answer(200, { ...OK, product }))
      await expect(
        fetchCatalogueProduct('user-1', 'bonami-cz:arlo'),
      ).rejects.toEqual(new CatalogueUnavailable('unavailable'))
    }
    vi.stubGlobal('fetch', answer(200, { ...OK, variants: [{ id: 1 }] }))
    await expect(
      fetchCatalogueProduct('user-1', 'bonami-cz:arlo'),
    ).rejects.toEqual(new CatalogueUnavailable('unavailable'))
  })

  it.each([
    [404, 'not-found'],
    [400, 'invalid'],
    [401, 'signed-out'],
    [409, 'other-user'],
    [429, 'too-many'],
    [503, 'unavailable'],
  ])('%i is %s', async (status, reason) => {
    vi.stubGlobal('fetch', answer(status, { status: reason }))
    await expect(
      fetchCatalogueProduct('user-1', 'bonami-cz:arlo'),
    ).rejects.toEqual(new CatalogueUnavailable(reason as never))
  })

  it('no answer at all is "unavailable"', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('offline'))),
    )
    await expect(
      fetchCatalogueProduct('user-1', 'bonami-cz:arlo'),
    ).rejects.toEqual(new CatalogueUnavailable('unavailable'))
  })
})

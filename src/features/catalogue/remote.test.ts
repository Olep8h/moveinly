import { afterEach, describe, expect, it, vi } from 'vitest'
import { CatalogueUnavailable, searchCatalogue } from './remote'

const body = { kinds: ['sofa'], sort: 'fit' as const, inStock: true }

const answer = (status: number, json: unknown) =>
  vi.fn(() => Promise.resolve(Response.json(json, { status })))

afterEach(() => vi.unstubAllGlobals())

describe('searchCatalogue', () => {
  it('names the account and returns the page', async () => {
    const fetchMock = answer(200, {
      status: 'ok',
      market: 'cz',
      results: [{ id: 'p1' }],
      nextCursor: null,
    })
    vi.stubGlobal('fetch', fetchMock)
    const page = await searchCatalogue('user-1', body)
    expect(page).toEqual({
      market: 'cz',
      results: [{ id: 'p1' }],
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
})

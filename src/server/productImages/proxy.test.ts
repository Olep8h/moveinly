import { describe, expect, it, vi } from 'vitest'
import {
  IMAGE_CACHE_CONTROL,
  MAX_IMAGE_BYTES,
  PROXY_USER_AGENT,
  answerProductImage,
} from './proxy'
import type { ProductImageCache } from './proxy'

const PICTURE = 'https://1.bonami.cz/images/products/sofa.jpg'
const BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4])

/** A visitor's request for a picture, with everything a browser and Cloudflare put on it. */
function visit(address: string | null, headers: Record<string, string> = {}) {
  const url = new URL('https://moveinly.example/api/product-image')
  if (address !== null) url.searchParams.set('u', address)
  return new Request(url, {
    headers: {
      'cf-connecting-ip': '203.0.113.7',
      'x-forwarded-for': '203.0.113.7',
      'x-real-ip': '203.0.113.7',
      'true-client-ip': '203.0.113.7',
      cookie: 'session=secret',
      referer: 'https://moveinly.example/catalog',
      'user-agent': 'Visitor Browser/1.0',
      'accept-language': 'cs',
      ...headers,
    },
  })
}

/** A cache in memory, as `caches.default` behaves: a stored body is read whole. */
function memoryCache() {
  const stored = new Map<string, Response>()
  const cache: ProductImageCache = {
    match: vi.fn(async (key: Request) => stored.get(key.url)?.clone()),
    put: vi.fn(async (key: Request, response: Response) => {
      const body = await response.arrayBuffer()
      stored.set(key.url, new Response(body, response))
    }),
  }
  return { cache, stored }
}

function image(
  body: BodyInit | null = BYTES,
  headers: Record<string, string> = {},
  status = 200,
) {
  return new Response(body, {
    status,
    headers: { 'content-type': 'image/jpeg', ...headers },
  })
}

/** A body sent in pieces with no stated length. */
function pieces(count: number, size: number): ReadableStream<Uint8Array> {
  let sent = 0
  return new ReadableStream({
    pull(controller) {
      if (sent === count) return controller.close()
      sent += 1
      controller.enqueue(new Uint8Array(size))
    },
  })
}

/** Runs the proxy and waits for the work it hands to `waitUntil` (the cache write). */
async function answer(
  request: Request,
  fetcher: typeof fetch,
  cache: ProductImageCache | null = memoryCache().cache,
) {
  const later: Promise<unknown>[] = []
  const response = await answerProductImage(request, {
    cache,
    fetch: fetcher,
    waitUntil: (promise) => later.push(promise),
  })
  const body = response.ok ? new Uint8Array(await response.arrayBuffer()) : null
  await Promise.allSettled(later)
  return { response, body }
}

function fetchAnswering(...responses: Response[]) {
  const queue = [...responses]
  return vi.fn<typeof fetch>(async () => {
    const next = queue.shift()
    if (!next) throw new Error('no more answers')
    return next
  })
}

describe('answerProductImage', () => {
  it('answers 404 for a host that is not a shop picture host, without fetching', async () => {
    const fetcher = fetchAnswering(image())
    const { response } = await answer(
      visit('https://img.example/a.jpg'),
      fetcher,
    )
    expect(response.status).toBe(404)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('refuses http', async () => {
    const fetcher = fetchAnswering(image())
    const { response } = await answer(
      visit('http://1.bonami.cz/images/products/sofa.jpg'),
      fetcher,
    )
    expect(response.status).toBe(404)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('answers 404 without an address', async () => {
    const fetcher = fetchAnswering(image())
    const { response } = await answer(visit(null), fetcher)
    expect(response.status).toBe(404)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('serves a cached answer without fetching', async () => {
    const { cache } = memoryCache()
    await answer(visit(PICTURE), fetchAnswering(image()), cache)
    const fetcher = fetchAnswering()
    const { response, body } = await answer(visit(PICTURE), fetcher, cache)
    expect(fetcher).not.toHaveBeenCalled()
    expect(response.status).toBe(200)
    expect(body).toEqual(BYTES)
  })

  it('sends nothing of the visitor, only our own user agent', async () => {
    const fetcher = fetchAnswering(image())
    await answer(visit(PICTURE), fetcher)
    expect(fetcher).toHaveBeenCalledOnce()
    const [target, init] = fetcher.mock.calls[0]
    expect(String(target)).toBe(PICTURE)
    const sent = new Headers(init?.headers)
    for (const name of [
      'cf-connecting-ip',
      'x-forwarded-for',
      'x-real-ip',
      'true-client-ip',
      'cookie',
      'referer',
      'accept-language',
    ])
      expect(sent.has(name), name).toBe(false)
    expect(sent.get('user-agent')).toBe(PROXY_USER_AGENT)
    expect(init?.redirect).toBe('manual')
    expect(init?.signal).toBeInstanceOf(AbortSignal)
    expect(init?.referrer ?? '').toBe('')
  })

  it('answers the picture and stores it for a week', async () => {
    const { cache, stored } = memoryCache()
    const { response, body } = await answer(
      visit(PICTURE),
      fetchAnswering(
        image(BYTES, {
          'content-length': String(BYTES.byteLength),
          'set-cookie': 'shop=1',
          'content-type': 'image/jpeg; charset=binary',
        }),
      ),
      cache,
    )
    expect(response.status).toBe(200)
    expect(body).toEqual(BYTES)
    expect(response.headers.get('content-type')).toBe('image/jpeg')
    expect(response.headers.get('cache-control')).toBe(IMAGE_CACHE_CONTROL)
    expect(IMAGE_CACHE_CONTROL).toBe('public, max-age=604800')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    // Other sites cannot show our copies on their pages.
    expect(response.headers.get('cross-origin-resource-policy')).toBe(
      'same-origin',
    )
    expect(response.headers.get('set-cookie')).toBeNull()
    expect(stored.size).toBe(1)
    const kept = [...stored.values()][0]
    expect(kept.headers.get('cache-control')).toBe(IMAGE_CACHE_CONTROL)
    expect(kept.headers.get('set-cookie')).toBeNull()
    expect(new Uint8Array(await kept.clone().arrayBuffer())).toEqual(BYTES)
  })

  it('keeps one cache entry for a picture however its address is written', async () => {
    const { cache, stored } = memoryCache()
    await answer(visit(PICTURE), fetchAnswering(image()), cache)
    await answer(visit(`${PICTURE}#top`), fetchAnswering(image()), cache)
    expect(stored.size).toBe(1)
  })

  it('takes every allowed picture type and refuses anything else', async () => {
    for (const type of ['image/png', 'image/webp', 'image/avif', 'image/gif']) {
      const { response } = await answer(
        visit(PICTURE),
        fetchAnswering(image(BYTES, { 'content-type': type })),
      )
      expect(response.status, type).toBe(200)
    }
    for (const type of [
      'text/html',
      'image/svg+xml',
      'application/octet-stream',
      '',
    ]) {
      const { cache, stored } = memoryCache()
      const { response } = await answer(
        visit(PICTURE),
        fetchAnswering(image(BYTES, { 'content-type': type })),
        cache,
      )
      expect(response.status, type).toBe(502)
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(stored.size).toBe(0)
    }
  })

  it('follows a redirect within the picture hosts', async () => {
    const fetcher = fetchAnswering(
      image(null, { location: '/images/products/sofa-2.jpg' }, 301),
      image(),
    )
    const { response } = await answer(visit(PICTURE), fetcher)
    expect(response.status).toBe(200)
    expect(String(fetcher.mock.calls[1][0])).toBe(
      'https://1.bonami.cz/images/products/sofa-2.jpg',
    )
  })

  it('does not follow a redirect to a host off the list', async () => {
    const fetcher = fetchAnswering(
      image(null, { location: 'https://tracker.example/pixel.jpg' }, 302),
      image(),
    )
    const { response } = await answer(visit(PICTURE), fetcher)
    expect(response.status).toBe(502)
    expect(fetcher).toHaveBeenCalledOnce()
  })

  it('follows at most three redirects', async () => {
    const hop = () => image(null, { location: PICTURE }, 302)
    const fetcher = fetchAnswering(hop(), hop(), hop(), hop(), image())
    const { response } = await answer(visit(PICTURE), fetcher)
    expect(response.status).toBe(502)
    expect(fetcher).toHaveBeenCalledTimes(4)
  })

  it('refuses a picture that says it is over 5 MB, before reading it', async () => {
    const { cache, stored } = memoryCache()
    const { response } = await answer(
      visit(PICTURE),
      fetchAnswering(
        image(pieces(1, 10), { 'content-length': String(MAX_IMAGE_BYTES + 1) }),
      ),
      cache,
    )
    expect(response.status).toBe(502)
    expect(stored.size).toBe(0)
  })

  it('cuts and refuses a picture of no stated length once it passes 5 MB', async () => {
    const { cache, stored } = memoryCache()
    const { response } = await answer(
      visit(PICTURE),
      fetchAnswering(image(pieces(6, 1024 * 1024))),
      cache,
    )
    expect(response.status).toBe(502)
    expect(stored.size).toBe(0)
  })

  it('answers a picture of no stated length under the limit', async () => {
    const { response, body } = await answer(
      visit(PICTURE),
      fetchAnswering(image(pieces(3, 1000))),
    )
    expect(response.status).toBe(200)
    expect(body?.byteLength).toBe(3000)
  })

  it('cuts a picture that sends more than it said and stores nothing', async () => {
    const { cache, stored } = memoryCache()
    const writes: Promise<unknown>[] = []
    const response = await answerProductImage(visit(PICTURE), {
      cache,
      fetch: fetchAnswering(
        image(pieces(6, 1024 * 1024), { 'content-length': '1000' }),
      ),
      waitUntil: (promise) => writes.push(promise),
    })
    await expect(response.arrayBuffer()).rejects.toThrow()
    await Promise.allSettled(writes)
    expect(response.status).toBe(200)
    expect(cache.put).toHaveBeenCalled()
    expect(stored.size).toBe(0)
  })

  it('answers 502 when the shop refuses or cannot be reached', async () => {
    expect(
      (await answer(visit(PICTURE), fetchAnswering(image(null, {}, 404))))
        .response.status,
    ).toBe(502)
    const failing = vi.fn<typeof fetch>(async () => {
      throw new DOMException('timed out', 'TimeoutError')
    })
    const { response } = await answer(visit(PICTURE), failing)
    expect(response.status).toBe(502)
    expect(response.headers.get('cache-control')).toBe('no-store')
  })

  it('still answers when there is no cache, or the cache fails', async () => {
    expect(
      (await answer(visit(PICTURE), fetchAnswering(image()), null)).response
        .status,
    ).toBe(200)
    const broken: ProductImageCache = {
      match: vi.fn(async () => {
        throw new Error('cache down')
      }),
      put: vi.fn(async () => {
        throw new Error('cache down')
      }),
    }
    const { response, body } = await answer(
      visit(PICTURE),
      fetchAnswering(image()),
      broken,
    )
    expect(response.status).toBe(200)
    expect(body).toEqual(BYTES)
  })
})

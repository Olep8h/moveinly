import { describe, expect, it, vi } from 'vitest'
import {
  CACHE_SECONDS,
  IMAGE_CACHE_CONTROL,
  MAX_IMAGE_BYTES,
  PROXY_USER_AGENT,
  answerProductImage,
} from './proxy'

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

/** A shop's answer with a picture; it states its length unless told otherwise. */
function image(
  body: BodyInit | null = BYTES,
  headers: Record<string, string> = {},
  status = 200,
) {
  return new Response(body, {
    status,
    headers: {
      'content-type': 'image/jpeg',
      ...(body === BYTES ? { 'content-length': String(BYTES.byteLength) } : {}),
      ...headers,
    },
  })
}

async function answer(request: Request, fetcher: typeof fetch) {
  const response = await answerProductImage(request, { fetch: fetcher })
  const body = response.ok ? new Uint8Array(await response.arrayBuffer()) : null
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

  it("asks Cloudflare's cache to keep the shop's answer a week", async () => {
    const fetcher = fetchAnswering(image())
    await answer(visit(PICTURE), fetcher)
    const init = fetcher.mock.calls[0][1] as RequestInit & {
      cf?: { cacheEverything?: boolean; cacheTtl?: number }
    }
    expect(CACHE_SECONDS).toBe(604_800)
    expect(init.cf).toEqual({ cacheEverything: true, cacheTtl: CACHE_SECONDS })
  })

  it('passes the picture on as it comes, with our headers only', async () => {
    const { response, body } = await answer(
      visit(PICTURE),
      fetchAnswering(
        image(BYTES, {
          'set-cookie': 'shop=1',
          'content-type': 'image/jpeg; charset=binary',
          'x-shop-secret': '1',
        }),
      ),
    )
    expect(response.status).toBe(200)
    expect(body).toEqual(BYTES)
    expect(response.headers.get('content-type')).toBe('image/jpeg')
    expect(response.headers.get('content-length')).toBe(
      String(BYTES.byteLength),
    )
    expect(response.headers.get('cache-control')).toBe(IMAGE_CACHE_CONTROL)
    expect(IMAGE_CACHE_CONTROL).toBe('public, max-age=604800')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    // Other sites cannot show our copies on their pages.
    expect(response.headers.get('cross-origin-resource-policy')).toBe(
      'same-origin',
    )
    expect(response.headers.get('set-cookie')).toBeNull()
    expect(response.headers.get('x-shop-secret')).toBeNull()
  })

  it('refuses a picture that does not state its length', async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(BYTES)
        controller.close()
      },
    })
    const { response } = await answer(
      visit(PICTURE),
      fetchAnswering(image(stream)),
    )
    expect(response.status).toBe(502)
    expect(response.headers.get('cache-control')).toBe('no-store')
  })

  it('refuses a picture that says it is over 5 MB, before reading it', async () => {
    let read = false
    // No pull until something reads it.
    const stream = new ReadableStream<Uint8Array>(
      {
        pull(controller) {
          read = true
          controller.close()
        },
      },
      { highWaterMark: 0 },
    )
    const { response } = await answer(
      visit(PICTURE),
      fetchAnswering(
        image(stream, { 'content-length': String(MAX_IMAGE_BYTES + 1) }),
      ),
    )
    expect(response.status).toBe(502)
    expect(read).toBe(false)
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
      const { response } = await answer(
        visit(PICTURE),
        fetchAnswering(image(BYTES, { 'content-type': type })),
      )
      expect(response.status, type).toBe(502)
      expect(response.headers.get('cache-control')).toBe('no-store')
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
})

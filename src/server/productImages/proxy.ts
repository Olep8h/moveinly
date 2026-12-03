// Product pictures of the catalogue's shops, fetched by our Worker so that the visitor's browser
// never asks a shop's server (the privacy text promises it: a shop sees the visitor only once they
// follow a Shop link). Only the shops' picture hosts are fetched (`hosts.ts`): the proxy is never
// a way to fetch the web. Nothing of the visitor goes along (no address, cookie, referrer or user
// agent), only a fixed user agent of ours. The bytes are passed on as they come, never decoded or
// resized (a Worker on the free plan has 10 ms of CPU per request), and kept in the cache a week.
import { readPictureBody } from '../catalogue/pictureBody'
import { productImageAddress } from './hosts'

/** The most a picture may weigh. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
/** How long a browser and our cache keep a picture: a week. */
export const IMAGE_CACHE_CONTROL = 'public, max-age=604800'
/** Who we are to a shop's picture server; the same for every visitor. */
export const PROXY_USER_AGENT =
  'Mozilla/5.0 (compatible; moveinly-images/1.0; +https://moveinly.moveinly.workers.dev)'
/** The picture types passed on. SVG is not one: it can carry script. */
const IMAGE_TYPES: ReadonlySet<string> = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
])
const MAX_REDIRECTS = 3
/** For the whole fetch: every redirect and the body. */
const TIMEOUT_MS = 10_000

/** The part of the Workers cache (`caches.default`) the proxy uses. */
export interface ProductImageCache {
  match: (key: Request) => Promise<Response | undefined>
  put: (key: Request, response: Response) => Promise<void>
}

export interface ProductImageContext {
  /** `caches.default` in a Worker; null where there is none. */
  cache: ProductImageCache | null
  fetch: typeof fetch
  /** Keeps the cache write going after the answer is sent (`waitUntil` of the Worker). */
  waitUntil?: (promise: Promise<unknown>) => void
}

/** A picture as the shop's server answered it, checked but not yet read. */
interface Fetched {
  response: Response
  type: string
  /** The length the server stated; null when it stated none. */
  length: number | null
}

/** `GET /api/product-image?u=<a picture's address>`. Never throws. */
export async function answerProductImage(
  request: Request,
  ctx: ProductImageContext,
): Promise<Response> {
  const address = new URL(request.url).searchParams.get('u')
  const target = address === null ? null : productImageAddress(address)
  if (!target) return refuse(404)
  // One entry per picture, whatever else the request's address carries.
  const key = new Request(
    new URL(
      `/api/product-image?u=${encodeURIComponent(target.href)}`,
      request.url,
    ),
  )
  const cached = await ctx.cache?.match(key).catch(() => undefined)
  if (cached) return cached

  const fetched = await fetchPicture(target, ctx.fetch)
  if (!fetched) return refuse(502)
  const { response, type, length } = fetched

  if (length === null) {
    // No stated length: read it whole, up to the limit, so a picture that is too large is
    // refused with a 502 rather than cut in the middle of an answer.
    const bytes = await readPictureBody(response, MAX_IMAGE_BYTES).catch(
      () => null,
    )
    if (!bytes) return refuse(502)
    store(
      ctx,
      key,
      new Response(bytes, { headers: pictureHeaders(type, bytes.byteLength) }),
    )
    return new Response(bytes, {
      headers: pictureHeaders(type, bytes.byteLength),
    })
  }

  // A stated length: passed on as it comes. A server that sends more than it said is cut at the
  // limit; the answer then breaks and the cache refuses it (a stream that fails is not stored).
  const body = response.body?.pipeThrough(limitTo(MAX_IMAGE_BYTES))
  if (!body) return refuse(502)
  const [toVisitor, toCache] = body.tee()
  store(
    ctx,
    key,
    new Response(toCache, { headers: pictureHeaders(type, length) }),
  )
  return new Response(toVisitor, { headers: pictureHeaders(type, length) })
}

function refuse(status: 404 | 502): Response {
  return new Response(null, {
    status,
    headers: { 'cache-control': 'no-store' },
  })
}

function pictureHeaders(type: string, length: number): Headers {
  return new Headers({
    'content-type': type,
    'content-length': String(length),
    'cache-control': IMAGE_CACHE_CONTROL,
    'x-content-type-options': 'nosniff',
    // Only our own pages may show our copies: we are not a picture host for other sites.
    'cross-origin-resource-policy': 'same-origin',
  })
}

function store(ctx: ProductImageContext, key: Request, response: Response) {
  if (!ctx.cache) {
    void response.body?.cancel().catch(() => undefined)
    return
  }
  let writing: Promise<unknown>
  try {
    writing = ctx.cache.put(key, response).catch(() => undefined)
  } catch {
    return
  }
  if (ctx.waitUntil) ctx.waitUntil(writing)
}

/**
 * Fetches the picture, following at most three redirects and only to the shops' picture hosts.
 * Null when the server refuses, is not reached in time, or answers with no picture of a taken
 * type and size.
 */
async function fetchPicture(
  first: URL,
  fetcher: typeof fetch,
): Promise<Fetched | null> {
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  // Made here, never copied from the visitor's request.
  const headers = {
    accept: 'image/webp,image/jpeg,image/png,image/gif,image/*;q=0.8',
    'user-agent': PROXY_USER_AGENT,
  }
  let url = first
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const response = await fetcher(url.href, {
        headers,
        redirect: 'manual',
        signal,
      })
      if (response.status >= 300 && response.status < 400) {
        await discard(response)
        const location = response.headers.get('location')
        const next = location
          ? productImageAddress(new URL(location, url).href)
          : null
        if (!next) return null
        url = next
        continue
      }
      const type = (response.headers.get('content-type') ?? '')
        .split(';')[0]
        .trim()
        .toLowerCase()
      const length = statedLength(response)
      if (
        !response.ok ||
        !IMAGE_TYPES.has(type) ||
        (length !== null && (length === 0 || length > MAX_IMAGE_BYTES))
      ) {
        await discard(response)
        return null
      }
      return { response, type, length }
    }
    return null
  } catch {
    return null
  }
}

function statedLength(response: Response): number | null {
  const stated = response.headers.get('content-length')
  if (stated === null || !/^\d{1,12}$/.test(stated.trim())) return null
  return Number(stated)
}

async function discard(response: Response) {
  await response.body?.cancel().catch(() => undefined)
}

/** Passes bytes on until there are more than `limit`, then fails the stream. */
function limitTo(limit: number): TransformStream<Uint8Array, Uint8Array> {
  let length = 0
  return new TransformStream({
    transform(chunk, controller) {
      length += chunk.byteLength
      if (length > limit) controller.error(new Error('picture-too-large'))
      else controller.enqueue(chunk)
    },
  })
}

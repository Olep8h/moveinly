// Product pictures of the catalogue's shops, fetched by our Worker so that the visitor's browser
// never asks a shop's server (the privacy text promises it: a shop sees the visitor only once they
// follow a Shop link). Only the shops' picture hosts are fetched (`hosts.ts`): the proxy is never
// a way to fetch the web. Nothing of the visitor goes along (no address, cookie, referrer or user
// agent), only a fixed user agent of ours. The body is passed on as the shop sent it, never read,
// counted, decoded or resized (a Worker on the free plan has 10 ms of CPU per request), and
// Cloudflare's own cache keeps the shop's answer a week (`cf.cacheEverything` on the fetch).
import { productImageAddress } from './hosts'
import { PRODUCTION_ORIGIN } from '#/lib/site'

/** The most a picture may weigh. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
/** How long Cloudflare's cache and a browser keep a picture: a week. */
export const CACHE_SECONDS = 604_800
export const IMAGE_CACHE_CONTROL = `public, max-age=${CACHE_SECONDS}`
/** Who we are to a shop's picture server; the same for every visitor. */
export const PROXY_USER_AGENT = `Mozilla/5.0 (compatible; moveinly-images/1.0; +${PRODUCTION_ORIGIN})`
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

export interface ProductImageContext {
  fetch: typeof fetch
}

/** `GET /api/product-image?u=<a picture's address>`. Never throws. */
export async function answerProductImage(
  request: Request,
  ctx: ProductImageContext,
): Promise<Response> {
  const address = new URL(request.url).searchParams.get('u')
  const target = address === null ? null : productImageAddress(address)
  if (!target) return refuse(404)
  const fetched = await fetchPicture(target, ctx.fetch)
  if (!fetched) return refuse(502)
  return new Response(fetched.response.body, {
    headers: pictureHeaders(fetched.type, fetched.length),
  })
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

/**
 * Fetches the picture, following at most three redirects and only to the shops' picture hosts.
 * Null when the server refuses, is not reached in time, or answers with no picture of a taken
 * type and size.
 */
async function fetchPicture(
  first: URL,
  fetcher: typeof fetch,
): Promise<{ response: Response; type: string; length: number } | null> {
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  // Made here, never copied from the visitor's request.
  const headers = {
    accept: 'image/webp,image/jpeg,image/png,image/gif,image/*;q=0.8',
    'user-agent': PROXY_USER_AGENT,
  }
  let url = first
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const init: RequestInit & {
        cf: { cacheEverything: boolean; cacheTtl: number }
      } = {
        headers,
        redirect: 'manual',
        signal,
        cf: { cacheEverything: true, cacheTtl: CACHE_SECONDS },
      }
      const response = await fetcher(url.href, init)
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
        // No stated length: refused, so nothing is read or counted here.
        length === null ||
        length === 0 ||
        length > MAX_IMAGE_BYTES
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

// Who may ask the server to read a shop's page. The lookup makes the server fetch an address
// somebody typed, so it is kept to the app's own pages and to a few requests a minute per
// visitor: it must not become a way to fetch the web, or to load shops, under the app's name.
import { env } from 'cloudflare:workers'

/** The part of Cloudflare's rate limiting binding that is used. */
export interface RateLimiter {
  limit: (options: { key: string }) => Promise<{ success: boolean }>
}

/** The limiter of the lookups (`LOOKUP_LIMITER` in `wrangler.jsonc`), or null where there is none (tests). */
export function lookupLimiter(): RateLimiter | null {
  return limiterOf(env.LOOKUP_LIMITER)
}

/** A rate-limiting binding of the Worker's environment, or null when it is not one. */
export function limiterOf(binding: unknown): RateLimiter | null {
  return typeof binding === 'object' &&
    binding !== null &&
    'limit' in binding &&
    typeof binding.limit === 'function'
    ? (binding as RateLimiter)
    : null
}

export async function mayLookUp(
  request: {
    /** The `Origin` header: the site of the page that sent the request. */
    origin: string | null
    /** The `Host` header: the app's own address as the visitor reached it. */
    host: string | null
    ip: string | null
  },
  limiter: RateLimiter | null,
): Promise<'ok' | 'forbidden' | 'slow-down'> {
  let originHost: string | null = null
  try {
    originHost = request.origin ? new URL(request.origin).host : null
  } catch {
    // Not an address ("null" from a sandboxed page): nobody we know.
  }
  if (!request.host || !originHost || originHost !== request.host)
    return 'forbidden'
  if (!limiter) return 'ok'
  try {
    const { success } = await limiter.limit({ key: request.ip ?? 'unknown' })
    return success ? 'ok' : 'slow-down'
  } catch {
    // A limiter that is down must not take the feature down with it.
    return 'ok'
  }
}

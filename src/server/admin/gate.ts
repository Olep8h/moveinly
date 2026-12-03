// The door in front of the owner's pages, at the Worker's entry (`src/server.ts`): a request for
// `/admin/*` or `/api/admin/*` from anyone but the owner is answered exactly as a path that does
// not exist is answered (the app's not-found page, or what an unknown path gives that kind of
// request), so nothing tells that the page is there. The paths are matched more loosely than the
// router matches them (any case, escapes, doubled slashes), so the door errs on the side of
// closing; the API's own check (`api.ts`) is the second lock.
import { hasOwners, isOwner } from './owner'

/** No route has this path: answering it is answering "there is nothing here". */
export const NOT_FOUND_PATH = '/__not-found__'

const LOCALE_PREFIX = /^\/cs(?=\/|$)/
const ADMIN = /^(?:\/api)?\/admin(?:\/|$)/

/** The path as the router may come to see it: decoded, lower case, single slashes, no language prefix. */
function looseFormOf(pathname: string): string | null {
  let decoded: string
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    return null
  }
  return decoded
    .toLowerCase()
    .replace(/\/{2,}/g, '/')
    .replace(LOCALE_PREFIX, '')
}

/** True for the owner's page and its API, however the path is written. */
export function isAdminPath(pathname: string): boolean {
  const loose = looseFormOf(pathname)
  if (loose !== null) return ADMIN.test(loose)
  // A path that cannot be decoded: closed when it could be an admin one at all.
  return /admin/i.test(pathname)
}

export interface GateDeps {
  /** Who a cookie header belongs to (`userIdFromCookies`). */
  userIdOf: (cookie: string | null) => Promise<string | null>
  /** The Worker secret `OWNER_USER_IDS`. */
  ownerIds: string | undefined
}

/**
 * The request to answer: the one asked, or, for an admin path and anyone but the owner, the same
 * kind of request (method and headers, no body) for a path that does not exist, in the same language.
 */
export async function gateAdminRequest(
  request: Request,
  deps: GateDeps,
): Promise<Request> {
  const url = new URL(request.url)
  if (!isAdminPath(url.pathname)) return request
  if (await isOwnerRequest(request, deps)) return request
  const prefix = LOCALE_PREFIX.test(url.pathname.toLowerCase()) ? '/cs' : ''
  return new Request(new URL(`${prefix}${NOT_FOUND_PATH}`, url.origin), {
    method: request.method,
    headers: request.headers,
  })
}

async function isOwnerRequest(
  request: Request,
  deps: GateDeps,
): Promise<boolean> {
  // Without the secret nobody is the owner: the session is not even asked.
  if (!hasOwners(deps.ownerIds)) return false
  try {
    return isOwner(
      await deps.userIdOf(request.headers.get('cookie')),
      deps.ownerIds,
    )
  } catch {
    return false
  }
}

/**
 * A not-found answer is never kept by a browser or a cache (`no-store`), whatever path it is for,
 * so the owner's paths and unknown ones look the same. An answer that says how to cache it keeps that.
 */
export function noStoreWhenNotFound(response: Response): Response {
  if (response.status !== 404 || response.headers.has('cache-control'))
    return response
  const headers = new Headers(response.headers)
  headers.set('cache-control', 'no-store')
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

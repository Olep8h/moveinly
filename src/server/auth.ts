// Sign-in is done by Neon's hosted Better Auth service (owner's decision of 2026-11-14): accounts,
// password hashing and sessions live there, next to the database. The app reaches it only through
// its own address (`/api/auth/*`, see the route), so the session cookie belongs to the app.
import { env } from 'cloudflare:workers'

/** The base address of the auth service; null while it is not configured. */
export function authUrl(): string | null {
  const url = env.NEON_AUTH_URL
  return typeof url === 'string' && url !== '' ? url.replace(/\/$/, '') : null
}

/** Headers of the browser's request that the auth service needs; nothing else is passed on. */
const FORWARDED = ['cookie', 'content-type', 'origin', 'user-agent', 'accept']

/**
 * Passes a request for `/api/auth/<path>` on to the auth service and gives its answer back,
 * cookies included. Answers 503 while the service is not configured.
 */
export async function forwardToAuth(
  request: Request,
  path: string,
): Promise<Response> {
  const base = authUrl()
  if (!base) return Response.json({ code: 'AUTH_UNAVAILABLE' }, { status: 503 })
  // Only paths of the service itself: no way out of it with "..", no other host.
  if (!/^[\w./-]*$/.test(path) || path.includes('..'))
    return Response.json({ code: 'NOT_FOUND' }, { status: 404 })

  const headers = new Headers()
  for (const name of FORWARDED) {
    const value = request.headers.get(name)
    if (value !== null) headers.set(name, value)
  }
  const { search } = new URL(request.url)
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
  const answer = await fetch(`${base}/${path}${search}`, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
    redirect: 'manual',
  })
  // A fresh response: the body as it came, the status, and the headers the browser needs.
  const passed = new Headers()
  for (const name of ['content-type', 'location', 'cache-control']) {
    const value = answer.headers.get(name)
    if (value !== null) passed.set(name, value)
  }
  for (const cookie of answer.headers.getSetCookie())
    passed.append('set-cookie', cookie)
  return new Response(answer.body, { status: answer.status, headers: passed })
}

/** Who a cookie header belongs to, as the auth service sees it; null for nobody. */
export async function userIdFromCookies(
  cookie: string | null,
): Promise<string | null> {
  const base = authUrl()
  if (!base || !cookie) return null
  try {
    const answer = await fetch(`${base}/get-session`, { headers: { cookie } })
    if (!answer.ok) return null
    const session: unknown = await answer.json()
    const id = (session as { user?: { id?: unknown } } | null)?.user?.id
    return typeof id === 'string' && id !== '' ? id : null
  } catch {
    return null
  }
}

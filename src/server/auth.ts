// Sign-in is done by Neon's hosted Better Auth service (owner's decision of 2026-11-14): accounts,
// password hashing and sessions live there, next to the database. The app reaches it only through
// its own address (`/api/auth/*`, see the route), so the session cookie belongs to the app.
// This file is the gate: what the browser may ask of the service, and what comes back.
import { env } from 'cloudflare:workers'
import { checkTurnstile } from './turnstile'

/** The base address of the auth service; null while it is not configured. */
export function authUrl(): string | null {
  const url = env.NEON_AUTH_URL
  return typeof url === 'string' && url !== '' ? url.replace(/\/$/, '') : null
}

/** The endpoints of the service the app uses. Everything else it offers (admin, tokens, organisations) is closed. */
const ALLOWED_PATHS = new Set([
  'ok',
  'get-session',
  'sign-in/email',
  'sign-in/social',
  'sign-up/email',
  'sign-out',
  'email-otp/send-verification-otp',
  'email-otp/verify-email',
  'email-otp/reset-password',
  'forget-password/email-otp',
  'delete-user',
])
/**
 * What a bot would hammer: guessing passwords, making accounts, having e-mails sent. These need
 * a fresh proof from Cloudflare Turnstile that a person is at the form (the `x-turnstile-token`
 * header), when the Worker has the secret to check it with.
 */
const GUARDED_PATHS = new Set([
  'sign-in/email',
  'sign-up/email',
  'email-otp/send-verification-otp',
  'forget-password/email-otp',
])
/** Sign-in requests are a few hundred bytes. */
const MAX_BODY_BYTES = 16_384
/** The service answers in well under a second; a hanging request must not hold a sync up. */
const UPSTREAM_TIMEOUT_MS = 8000
/** The cookies of the service. No other cookie of the app is sent to it. */
const AUTH_COOKIE = /^(?:__Secure-|__Host-)?neon-auth\./

function ownCookies(header: string | null): string | null {
  if (!header) return null
  const kept = header
    .split(';')
    .map((pair) => pair.trim())
    .filter((pair) => AUTH_COOKIE.test(pair))
  return kept.length > 0 ? kept.join('; ') : null
}

/**
 * A cookie of the service as the app hands it to the browser: bound to the app's own host, and
 * never sent along with a request another site makes (a session cookie that is, lets any
 * website act as the signed-in user).
 */
function ownSetCookie(cookie: string): string {
  const [pair, ...attributes] = cookie.split(';').map((part) => part.trim())
  const kept = attributes.filter(
    (attribute) => !/^(?:domain|samesite|path)\b/i.test(attribute),
  )
  return [pair, ...kept, 'Path=/', 'SameSite=Lax'].join('; ')
}

/** The e-mail address in a sign-in or sign-up request. */
function emailOf(body: ArrayBuffer | undefined): string | null {
  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(body))
    const email = (parsed as { email?: unknown } | null)?.email
    return typeof email === 'string' && email !== '' ? email : null
  } catch {
    return null
  }
}

function refuse(status: number, code: string): Response {
  return Response.json(
    { code },
    { status, headers: { 'cache-control': 'no-store' } },
  )
}

export interface AuthHooks {
  /**
   * A sign-up the service took, with the new account's id: the funnel's `signed_up` (owner,
   * 2026-12-04). The account has no session until its address is confirmed, so only the gate
   * sees it at the moment it is made. A failure here never changes the answer.
   */
  onSignedUp?: (userId: string) => Promise<void>
}

/** The new account's id in the service's answer to a sign-up. */
function signedUpId(text: string): string | null {
  try {
    const id = (JSON.parse(text) as { user?: { id?: unknown } } | null)?.user
      ?.id
    return typeof id === 'string' && id !== '' ? id : null
  } catch {
    return null
  }
}

/**
 * Passes a request for `/api/auth/<path>` on to the auth service and gives its answer back,
 * cookies included. Only the endpoints the app uses, only from the app's own pages, and only
 * small bodies; answers 503 while the service is not configured or does not answer.
 */
export async function forwardToAuth(
  request: Request,
  path: string,
  hooks: AuthHooks = {},
): Promise<Response> {
  const base = authUrl()
  if (!base) return refuse(503, 'AUTH_UNAVAILABLE')
  if (!ALLOWED_PATHS.has(path)) return refuse(404, 'NOT_FOUND')

  const url = new URL(request.url)
  const isRead = request.method === 'GET' || request.method === 'HEAD'
  // Anything that changes something must come from a page of the app itself: a browser names
  // the page a request comes from, and another website cannot fake that.
  if (!isRead && request.headers.get('origin') !== url.origin)
    return refuse(403, 'FORBIDDEN_ORIGIN')

  let body: ArrayBuffer | undefined
  if (!isRead) {
    body = await request.arrayBuffer()
    if (body.byteLength > MAX_BODY_BYTES) return refuse(413, 'TOO_LARGE')
  }
  if (GUARDED_PATHS.has(path) && !(await checkTurnstile(request)))
    return refuse(403, 'CAPTCHA_FAILED')

  const headers = new Headers()
  for (const name of ['content-type', 'origin', 'user-agent', 'accept']) {
    const value = request.headers.get(name)
    if (value !== null) headers.set(name, value)
  }
  const cookies = ownCookies(request.headers.get('cookie'))
  if (cookies) headers.set('cookie', cookies)
  // Who is really asking, for the service's own limits on attempts.
  const client = request.headers.get('cf-connecting-ip')
  if (client) headers.set('x-forwarded-for', client)

  let answer: Response
  try {
    answer = await fetch(`${base}/${path}${url.search}`, {
      method: request.method,
      headers,
      body,
      redirect: 'manual',
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    })
  } catch {
    return refuse(503, 'AUTH_UNAVAILABLE')
  }

  // After a sign-up the service sends the confirmation code itself: "Verify at Sign-up" is on in
  // Neon Auth on every branch (owner, 2026-12-11), and a second code from here would void the
  // first one people already have. Only an unconfirmed account that signs in gets its code from
  // here, so that the proof that a person is at the form (good for one request) covers it.
  let text: string | null = null
  if (path === 'sign-in/email' && answer.status === 403) {
    text = await answer.text()
    const email = text.includes('EMAIL_NOT_VERIFIED') ? emailOf(body) : null
    if (email)
      await fetch(`${base}/email-otp/send-verification-otp`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ email, type: 'email-verification' }),
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
      }).catch(() => undefined)
  }
  if (path === 'sign-up/email' && answer.ok && hooks.onSignedUp) {
    text = await answer.text()
    const newAccount = signedUpId(text)
    if (newAccount) await hooks.onSignedUp(newAccount).catch(() => undefined)
  }

  // A fresh response: the body as it came, the status, and only the headers the browser needs.
  const passed = new Headers({ 'cache-control': 'no-store' })
  const type = answer.headers.get('content-type')
  if (type !== null) passed.set('content-type', type)
  for (const cookie of answer.headers.getSetCookie())
    passed.append('set-cookie', ownSetCookie(cookie))
  return new Response(text ?? answer.body, {
    status: answer.status,
    headers: passed,
  })
}

/** A signed-in user as the auth service names them: the id, and the address when it gives one. */
export interface SessionUser {
  id: string
  email: string | null
}

/**
 * Who a cookie header belongs to, as the auth service sees it, with the address from the same
 * answer; null for nobody, for an address that was never confirmed, or when it cannot be asked.
 */
export async function userFromCookies(
  cookie: string | null,
): Promise<SessionUser | null> {
  const base = authUrl()
  const cookies = ownCookies(cookie)
  if (!base || !cookies) return null
  try {
    const answer = await fetch(`${base}/get-session`, {
      headers: { cookie: cookies },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    })
    if (!answer.ok) return null
    const session: unknown = await answer.json()
    const user = (
      session as {
        user?: { id?: unknown; email?: unknown; emailVerified?: unknown }
      } | null
    )?.user
    // An address that was never confirmed gets no account's data, whatever the service says.
    if (user?.emailVerified !== true) return null
    if (typeof user.id !== 'string' || user.id === '') return null
    return {
      id: user.id,
      email:
        typeof user.email === 'string' && user.email !== '' ? user.email : null,
    }
  } catch {
    return null
  }
}

/** Who a cookie header belongs to, as the auth service sees it; null for nobody, or when it cannot be asked. */
export async function userIdFromCookies(
  cookie: string | null,
): Promise<string | null> {
  return (await userFromCookies(cookie))?.id ?? null
}

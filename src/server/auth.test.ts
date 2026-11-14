import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { env } from 'cloudflare:workers'
import { forwardToAuth, userIdFromCookies } from './auth'

const APP = 'https://app.example'
const AUTH = 'https://auth.example/db/auth'

/** What the app asked of the auth service, and what the service answers. */
let asked: Array<{ url: string; init: RequestInit }>
let answer: () => Response

beforeEach(() => {
  env.NEON_AUTH_URL = AUTH
  env.TURNSTILE_SECRET = ''
  asked = []
  answer = () => Response.json({ ok: true })
  vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
    asked.push({ url, init })
    return Promise.resolve(answer())
  })
})
afterEach(() => vi.unstubAllGlobals())

const post = (
  path: string,
  headers: Record<string, string> = {},
  body = '{}',
) =>
  forwardToAuth(
    new Request(`${APP}/api/auth/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: APP, ...headers },
      body,
    }),
    path,
  )
const sent = (name: string) => new Headers(asked[0].init.headers).get(name)

describe('forwardToAuth', () => {
  it('passes a sign-in on to the service and gives its answer back', async () => {
    answer = () =>
      new Response('{"user":{}}', {
        status: 200,
        headers: { 'content-type': 'application/json', 'x-internal': 'secret' },
      })
    const response = await post('sign-in/email', {
      'cf-connecting-ip': '203.0.113.7',
    })
    expect(asked[0].url).toBe(`${AUTH}/sign-in/email`)
    expect(sent('x-forwarded-for')).toBe('203.0.113.7')
    expect(response.status).toBe(200)
    expect(await response.text()).toBe('{"user":{}}')
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.headers.get('x-internal')).toBeNull()
  })

  it('refuses what does not come from a page of the app', async () => {
    for (const origin of [
      'https://evil.example',
      'null',
      `${APP}.evil.example`,
    ])
      expect((await post('sign-in/email', { origin })).status).toBe(403)
    const noOrigin = await forwardToAuth(
      new Request(`${APP}/api/auth/sign-out`, { method: 'POST', body: '{}' }),
      'sign-out',
    )
    expect(noOrigin.status).toBe(403)
    expect(asked).toEqual([])
  })

  it('opens only the endpoints the app uses', async () => {
    for (const path of [
      'admin/list-users',
      'token',
      '../other',
      'sign-in/email/../../x',
      '',
      'organization/create',
    ])
      expect((await post(path)).status).toBe(404)
    expect(asked).toEqual([])
    expect((await post('delete-user')).status).toBe(200)
  })

  it('refuses a large body', async () => {
    expect((await post('sign-up/email', {}, 'x'.repeat(20_000))).status).toBe(
      413,
    )
    expect(asked).toEqual([])
  })

  it('sends the service its own cookies only, and binds the cookies it sets to the app', async () => {
    answer = () => {
      const headers = new Headers()
      headers.append(
        'set-cookie',
        '__Secure-neon-auth.session_token=abc; Domain=auth.example; Path=/db; HttpOnly; Secure; SameSite=None; Max-Age=600',
      )
      headers.append(
        'set-cookie',
        '__Secure-neon-auth.session_challenge=xyz; Secure; HttpOnly',
      )
      return new Response('{}', { headers })
    }
    const response = await post('sign-in/email', {
      cookie: 'theme=dark; __Secure-neon-auth.session_token=old; other=1',
    })
    expect(sent('cookie')).toBe('__Secure-neon-auth.session_token=old')
    expect(response.headers.getSetCookie()).toEqual([
      '__Secure-neon-auth.session_token=abc; HttpOnly; Secure; Max-Age=600; Path=/; SameSite=Lax',
      '__Secure-neon-auth.session_challenge=xyz; Secure; HttpOnly; Path=/; SameSite=Lax',
    ])
  })

  it('keeps the query of a read (the one-time token after Google), and needs no origin for it', async () => {
    const response = await forwardToAuth(
      new Request(`${APP}/api/auth/get-session?neon_auth_session_verifier=t1`),
      'get-session',
    )
    expect(response.status).toBe(200)
    expect(asked[0].url).toBe(
      `${AUTH}/get-session?neon_auth_session_verifier=t1`,
    )
  })

  it('answers "unavailable" when the service is not set up, or does not answer', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('timeout')))
    expect((await post('sign-in/email')).status).toBe(503)
    env.NEON_AUTH_URL = ''
    expect((await post('sign-in/email')).status).toBe(503)
  })
})

describe('userIdFromCookies', () => {
  const cookie = '__Secure-neon-auth.session_token=abc'

  it('is the id of a user whose address is confirmed', async () => {
    answer = () => Response.json({ user: { id: 'u1', emailVerified: true } })
    expect(await userIdFromCookies(`a=1; ${cookie}`)).toBe('u1')
    expect(sent('cookie')).toBe(cookie)
  })

  it('is nobody without a session, with an unconfirmed address, or when the service fails', async () => {
    expect(await userIdFromCookies(null)).toBeNull()
    expect(await userIdFromCookies('theme=dark')).toBeNull()
    expect(asked).toEqual([])
    answer = () => Response.json(null)
    expect(await userIdFromCookies(cookie)).toBeNull()
    answer = () => Response.json({ user: { id: 'u1', emailVerified: false } })
    expect(await userIdFromCookies(cookie)).toBeNull()
    answer = () => new Response('oops', { status: 500 })
    expect(await userIdFromCookies(cookie)).toBeNull()
  })
})

describe('forwardToAuth: proof that a person is at the form', () => {
  /** Turnstile says yes to the token "good"; the auth service answers as `answer` says. */
  beforeEach(() => {
    env.TURNSTILE_SECRET = 'secret'
    vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
      asked.push({ url, init })
      if (url.includes('turnstile')) {
        const check = JSON.parse(String(init.body)) as {
          response: string
          secret: string
        }
        return Promise.resolve(
          Response.json({
            success: check.response === 'good' && check.secret === 'secret',
          }),
        )
      }
      return Promise.resolve(answer())
    })
  })
  const upstream = () =>
    asked
      .filter((call) => call.url.startsWith(AUTH))
      .map((call) => call.url.replace(`${AUTH}/`, ''))

  it('lets a sign-in through only with a token Turnstile confirms', async () => {
    expect((await post('sign-in/email')).status).toBe(403)
    expect(
      (await post('sign-in/email', { 'x-turnstile-token': 'bad' })).status,
    ).toBe(403)
    expect(upstream()).toEqual([])
    expect(
      (await post('sign-in/email', { 'x-turnstile-token': 'good' })).status,
    ).toBe(200)
    expect(upstream()).toEqual(['sign-in/email'])
  })

  it('guards what sends e-mail, and leaves the rest alone', async () => {
    for (const path of [
      'sign-up/email',
      'email-otp/send-verification-otp',
      'forget-password/email-otp',
    ])
      expect((await post(path)).status).toBe(403)
    for (const path of ['email-otp/verify-email', 'sign-out', 'sign-in/social'])
      expect((await post(path)).status).toBe(200)
  })

  it('sends the confirmation code itself after a sign-up, and to an unconfirmed account that signs in', async () => {
    const body = JSON.stringify({ email: 'ann@example.com', password: 'x' })
    await post('sign-up/email', { 'x-turnstile-token': 'good' }, body)
    expect(upstream()).toEqual([
      'sign-up/email',
      'email-otp/send-verification-otp',
    ])
    expect(JSON.parse(String(asked.at(-1)?.init.body))).toEqual({
      email: 'ann@example.com',
      type: 'email-verification',
    })

    asked = []
    answer = () =>
      Response.json({ code: 'EMAIL_NOT_VERIFIED' }, { status: 403 })
    const response = await post(
      'sign-in/email',
      { 'x-turnstile-token': 'good' },
      body,
    )
    expect(upstream()).toEqual([
      'sign-in/email',
      'email-otp/send-verification-otp',
    ])
    expect(response.status).toBe(403)
    expect(await response.json()).toEqual({ code: 'EMAIL_NOT_VERIFIED' })

    // A wrong password sends nothing.
    asked = []
    answer = () =>
      Response.json({ code: 'INVALID_EMAIL_OR_PASSWORD' }, { status: 401 })
    await post('sign-in/email', { 'x-turnstile-token': 'good' }, body)
    expect(upstream()).toEqual(['sign-in/email'])
  })
})

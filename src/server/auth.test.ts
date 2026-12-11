import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { env } from 'cloudflare:workers'
import { forwardToAuth, userFromCookies, userIdFromCookies } from './auth'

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

describe('userFromCookies', () => {
  const cookie = '__Secure-neon-auth.session_token=abc'

  it('is the id and the address of a user whose address is confirmed', async () => {
    answer = () =>
      Response.json({
        user: { id: 'u1', email: 'ann@example.com', emailVerified: true },
      })
    expect(await userFromCookies(cookie)).toEqual({
      id: 'u1',
      email: 'ann@example.com',
    })
  })

  it('has no address when the service names none', async () => {
    answer = () => Response.json({ user: { id: 'u1', emailVerified: true } })
    expect(await userFromCookies(cookie)).toEqual({ id: 'u1', email: null })
  })

  it('is nobody with an unconfirmed address, or when the service fails', async () => {
    expect(await userFromCookies(null)).toBeNull()
    answer = () =>
      Response.json({
        user: { id: 'u1', email: 'ann@example.com', emailVerified: false },
      })
    expect(await userFromCookies(cookie)).toBeNull()
    answer = () => new Response('oops', { status: 500 })
    expect(await userFromCookies(cookie)).toBeNull()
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

  it('names a new account to the funnel when the sign-up is taken, before its address is confirmed', async () => {
    const signedUp: string[] = []
    const hooks = {
      onSignedUp: (id: string) => {
        signedUp.push(id)
        return Promise.resolve()
      },
    }
    const request = (path: string) =>
      new Request(`${APP}/api/auth/${path}`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: APP,
          'x-turnstile-token': 'good',
        },
        body: JSON.stringify({ email: 'ann@example.com', password: 'x' }),
      })
    answer = () =>
      Response.json({
        token: null,
        user: { id: 'user-7', emailVerified: false },
      })
    const response = await forwardToAuth(
      request('sign-up/email'),
      'sign-up/email',
      hooks,
    )
    expect(response.status).toBe(200)
    expect(signedUp).toEqual(['user-7'])

    // Not for a refused sign-up, nor for a sign-in.
    answer = () =>
      Response.json({ code: 'USER_ALREADY_EXISTS' }, { status: 422 })
    await forwardToAuth(request('sign-up/email'), 'sign-up/email', hooks)
    answer = () => Response.json({ user: { id: 'user-8' } })
    await forwardToAuth(request('sign-in/email'), 'sign-in/email', hooks)
    expect(signedUp).toEqual(['user-7'])
  })

  it('answers a sign-up whatever happens to the funnel', async () => {
    answer = () => Response.json({ token: null, user: { id: 'user-7' } })
    const response = await forwardToAuth(
      new Request(`${APP}/api/auth/sign-up/email`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: APP,
          'x-turnstile-token': 'good',
        },
        body: JSON.stringify({ email: 'ann@example.com', password: 'x' }),
      }),
      'sign-up/email',
      { onSignedUp: () => Promise.reject(new Error('database down')) },
    )
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      token: null,
      user: { id: 'user-7' },
    })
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

  it('asks for no code after a sign-up: the service sends it ("Verify at Sign-up"), and a second one would void the first', async () => {
    const body = JSON.stringify({ email: 'ann@example.com', password: 'x' })
    const response = await post(
      'sign-up/email',
      { 'x-turnstile-token': 'good' },
      body,
    )
    expect(response.status).toBe(200)
    expect(upstream()).toEqual(['sign-up/email'])
  })

  it('sends the confirmation code itself to an unconfirmed account that signs in', async () => {
    const body = JSON.stringify({ email: 'ann@example.com', password: 'x' })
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

describe('signing out (review of 2026-11-30)', () => {
  /**
   * A browser's cookies for the app: a cookie is known by its name, its path and whether it is
   * partitioned (a partitioned and an unpartitioned cookie of one name are two cookies in Chrome).
   * `Max-Age=0` removes the cookie with the same identity, and only that one.
   */
  function cookieJar() {
    const cookies = new Map<string, string>()
    const identity = (name: string, attributes: string[]) => {
      const path =
        attributes.find((a) => /^path=/i.test(a))?.slice(5) ?? '(default)'
      const partitioned = attributes.some((a) => /^partitioned$/i.test(a))
      return `${name}|${path}|${partitioned}`
    }
    return {
      take(response: Response) {
        for (const header of response.headers.getSetCookie()) {
          const [pair, ...attributes] = header.split(';').map((p) => p.trim())
          const [name, value] = pair.split('=')
          const key = identity(name, attributes)
          if (attributes.some((a) => /^max-age=0$/i.test(a)))
            cookies.delete(key)
          else cookies.set(key, `${name}=${value}`)
        }
      },
      header: () => [...cookies.values()].join('; ') || null,
    }
  }

  // What the auth service sets and clears, as it answered on 2026-11-30.
  const attributes = 'HttpOnly; Secure; Partitioned; Path=/; SameSite=None'
  const names = ['session_token', 'session_data', 'dont_remember'].map(
    (name) => `__Secure-neon-auth.${name}`,
  )
  const withCookies = (values: (name: string) => string) => {
    const headers = new Headers({ 'content-type': 'application/json' })
    for (const name of names)
      headers.append('set-cookie', `${name}=${values(name)}; ${attributes}`)
    return new Response('{}', { headers })
  }

  it('leaves no session cookie behind, so the server knows nobody any more', async () => {
    const sessions = new Set<string>()
    vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
      asked.push({ url, init })
      const cookie = new Headers(init.headers).get('cookie') ?? ''
      const token = /session_token=([^;]+)/.exec(cookie)?.[1]
      if (url.endsWith('/sign-in/email')) {
        sessions.add('t1')
        return Promise.resolve(withCookies(() => 't1; Max-Age=600'))
      }
      if (url.endsWith('/sign-out')) {
        if (token) sessions.delete(token)
        return Promise.resolve(withCookies(() => '; Max-Age=0'))
      }
      return Promise.resolve(
        Response.json(
          token && sessions.has(token)
            ? { user: { id: 'u1', emailVerified: true } }
            : null,
        ),
      )
    })
    const jar = cookieJar()
    jar.take(await post('sign-in/email'))
    expect(await userIdFromCookies(jar.header())).toBe('u1')

    jar.take(await post('sign-out', { cookie: jar.header() ?? '' }))
    expect(jar.header()).toBeNull()
    expect(await userIdFromCookies(jar.header())).toBeNull()
  })
})

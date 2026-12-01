import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  authFailureOf,
  fetchSession,
  sessionAnswerOf,
  setSessionEndedHandler,
  takeRedirectFailure,
} from './session'

describe('sessionAnswerOf', () => {
  it('reads a user', () => {
    expect(
      sessionAnswerOf(200, { user: { id: 'u1', email: 'a@b', name: 'A' } }),
    ).toEqual({ kind: 'user', user: { id: 'u1', email: 'a@b', name: 'A' } })
    // A name is not required.
    expect(sessionAnswerOf(200, { user: { id: 'u1', email: 'a@b' } })).toEqual({
      kind: 'user',
      user: { id: 'u1', email: 'a@b', name: '' },
    })
  })

  it("takes only the service's own answer for nobody", () => {
    expect(sessionAnswerOf(200, null)).toEqual({ kind: 'nobody' })
    expect(sessionAnswerOf(200, { session: null, user: null })).toEqual({
      kind: 'nobody',
    })
    expect(sessionAnswerOf(401, null)).toEqual({ kind: 'nobody' })
  })

  it('does not know when the service did not really answer', () => {
    expect(sessionAnswerOf(500, null)).toEqual({ kind: 'unknown' })
    expect(sessionAnswerOf(503, { user: null })).toEqual({ kind: 'unknown' })
    expect(sessionAnswerOf(200, { user: { id: 1 } })).toEqual({
      kind: 'unknown',
    })
    expect(sessionAnswerOf(200, 'Bad gateway')).toEqual({ kind: 'unknown' })
  })
})

describe('fetchSession', () => {
  const data = new Map<string, string>()
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  }
  const fetchMock = vi.fn<typeof fetch>()
  const ended = vi.fn((_ownerId: string) => Promise.resolve())

  beforeEach(() => {
    data.clear()
    fetchMock.mockReset()
    ended.mockClear()
    vi.stubGlobal('window', {
      localStorage: storage,
      location: { href: 'https://moveinly.test/projects' },
    })
    vi.stubGlobal('fetch', fetchMock)
    setSessionEndedHandler(ended)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    setSessionEndedHandler(() => Promise.resolve())
  })

  const answer = (status: number, body: unknown) =>
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify(body), { status }),
    )

  it('remembers the user, falls back on it without an answer, and forgets it when the service says nobody', async () => {
    const user = { id: 'u1', email: 'ann@example.com', name: 'Ann' }
    answer(200, { user, session: {} })
    expect(await fetchSession()).toEqual(user)

    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    expect(await fetchSession()).toEqual(user)

    answer(503, null)
    expect(await fetchSession()).toEqual(user)
    expect(ended).not.toHaveBeenCalled()

    answer(200, null)
    expect(await fetchSession()).toBeNull()
    expect(ended).toHaveBeenCalledTimes(1)
    expect(ended).toHaveBeenCalledWith('u1')

    // Forgotten: without an answer there is nobody to fall back on, and the end is told once.
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    expect(await fetchSession()).toBeNull()
    answer(401, null)
    expect(await fetchSession()).toBeNull()
    expect(ended).toHaveBeenCalledTimes(1)
  })

  it('first turns the token of a sign-in through Google into the session, once', async () => {
    const user = { id: 'u1', email: 'ann@example.com', name: 'Ann' }
    const location = {
      href: 'https://moveinly.test/account?next=%2Fprojects&neon_auth_session_verifier=t1',
    }
    const replaceState = vi.fn((_state: unknown, _unused: string, url: URL) => {
      location.href = url.href
    })
    vi.stubGlobal('window', {
      localStorage: storage,
      location,
      history: { state: null, replaceState },
    })
    answer(200, null)
    answer(200, { user, session: {} })
    expect(await fetchSession()).toEqual(user)
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/auth/get-session?neon_auth_session_verifier=t1',
      '/api/auth/get-session',
    ])
    expect(location.href).toBe('https://moveinly.test/account?next=%2Fprojects')

    answer(200, { user, session: {} })
    await fetchSession()
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock.mock.calls[2]?.[0]).toBe('/api/auth/get-session')
  })

  it('makes a question asked while the token is being exchanged wait for it', async () => {
    const user = { id: 'u1', email: 'ann@example.com', name: 'Ann' }
    // The same person was signed in here before, and comes back through Google.
    data.set('moveinly:account', JSON.stringify(user))
    const location = {
      href: 'https://moveinly.test/account?neon_auth_session_verifier=t1',
    }
    vi.stubGlobal('window', {
      localStorage: storage,
      location,
      history: {
        state: null,
        replaceState: (_state: unknown, _unused: string, url: URL) => {
          location.href = url.href
        },
      },
    })
    let finishExchange = () => {}
    let exchanged = false
    fetchMock.mockImplementation((input) => {
      if (String(input).includes('neon_auth_session_verifier')) {
        return new Promise<Response>((resolve) => {
          finishExchange = () => {
            exchanged = true
            resolve(new Response('{}', { status: 200 }))
          }
        })
      }
      // Until the token is exchanged, the service knows nobody.
      const body = exchanged ? { user, session: {} } : null
      return Promise.resolve(
        new Response(JSON.stringify(body), { status: 200 }),
      )
    })

    const first = fetchSession()
    const second = fetchSession()
    await new Promise((resolve) => setTimeout(resolve, 0))
    finishExchange()
    expect(await Promise.all([first, second])).toEqual([user, user])
    expect(ended).not.toHaveBeenCalled()
  })

  it('says the Google sign-in did not finish when the token could not be exchanged', async () => {
    const location = { href: 'https://moveinly.test/account' }
    vi.stubGlobal('window', {
      localStorage: storage,
      location,
      history: {
        state: null,
        replaceState: (_state: unknown, _unused: string, url: URL) => {
          location.href = url.href
        },
      },
    })
    const backFromGoogle = (token: string) => {
      location.href = `https://moveinly.test/account?neon_auth_session_verifier=${token}`
    }

    backFromGoogle('t1')
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    answer(200, null)
    expect(await fetchSession()).toBeNull()
    expect(takeRedirectFailure()).toBe('failed')
    // Said once.
    expect(takeRedirectFailure()).toBeNull()

    backFromGoogle('t2')
    answer(500, null)
    answer(200, null)
    await fetchSession()
    expect(takeRedirectFailure()).toBe('failed')

    // An exchange that worked says nothing.
    backFromGoogle('t3')
    answer(200, {})
    answer(200, null)
    await fetchSession()
    expect(takeRedirectFailure()).toBeNull()
  })

  it('still says nobody when the ended-session handler fails', async () => {
    const user = { id: 'u1', email: 'ann@example.com', name: 'Ann' }
    answer(200, { user })
    await fetchSession()
    ended.mockRejectedValueOnce(new Error('database closed'))
    answer(401, null)
    expect(await fetchSession()).toBeNull()
  })
})

describe('authFailureOf', () => {
  it('reads the codes the auth service answers with', () => {
    expect(authFailureOf(401, 'INVALID_EMAIL_OR_PASSWORD')).toBe(
      'wrong-credentials',
    )
    expect(authFailureOf(422, 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL')).toBe(
      'email-taken',
    )
    expect(authFailureOf(400, 'PASSWORD_TOO_SHORT')).toBe('weak-password')
    expect(authFailureOf(400, 'INVALID_EMAIL')).toBe('invalid-email')
    expect(authFailureOf(429, 'ANYTHING')).toBe('slow-down')
    expect(authFailureOf(403, 'EMAIL_NOT_VERIFIED')).toBe('email-not-verified')
    expect(authFailureOf(400, 'INVALID_OTP')).toBe('wrong-code')
    expect(authFailureOf(400, 'OTP_EXPIRED')).toBe('wrong-code')
    expect(authFailureOf(403, 'TOO_MANY_ATTEMPTS')).toBe('slow-down')
  })

  it('does not blame the user for what it does not understand', () => {
    expect(authFailureOf(500, undefined)).toBe('unavailable')
    expect(authFailureOf(0, null)).toBe('unavailable')
    expect(authFailureOf(503, 'AUTH_UNAVAILABLE')).toBe('unavailable')
    expect(authFailureOf(400, 'VALIDATION_ERROR')).toBe('unavailable')
  })
})

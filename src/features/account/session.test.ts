import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { track } from '#/features/events/track'
import {
  authFailureOf,
  fetchSession,
  SessionUnknownError,
  retrySession,
  sessionAnswerOf,
  setSessionEndedHandler,
  signInWithGoogle,
  takeRedirectFailure,
} from './session'
import { rememberAccount } from './rememberedAccount'

vi.mock('#/features/events/track', () => ({ track: vi.fn() }))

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
  // The tab's own storage: it lives through the trip to Google and back in the same tab.
  const tabData = new Map<string, string>()
  const tabStorage = {
    getItem: (key: string) => tabData.get(key) ?? null,
    setItem: (key: string, value: string) => void tabData.set(key, value),
    removeItem: (key: string) => void tabData.delete(key),
  }
  const fetchMock = vi.fn<typeof fetch>()
  const ended = vi.fn((_ownerId: string) => Promise.resolve())

  beforeEach(() => {
    data.clear()
    tabData.clear()
    fetchMock.mockReset()
    ended.mockClear()
    vi.mocked(track).mockClear()
    vi.stubGlobal('window', {
      localStorage: storage,
      sessionStorage: tabStorage,
      location: { href: 'https://moveinly.test/projects' },
    })
    vi.stubGlobal('fetch', fetchMock)
    setSessionEndedHandler(ended)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    setSessionEndedHandler(() => Promise.resolve())
  })

  /** A browser tab whose address can be changed by the code (`history.replaceState`). */
  const stubTab = (href: string) => {
    const location = { href, origin: 'https://moveinly.test', assign: vi.fn() }
    vi.stubGlobal('window', {
      localStorage: storage,
      sessionStorage: tabStorage,
      location,
      history: {
        state: null,
        replaceState: (_state: unknown, _unused: string, url: URL) => {
          location.href = url.href
        },
      },
    })
    return location
  }

  /**
   * "Continue with Google" pressed in this tab: the browser is sent to Google. Gives the address
   * the auth service sends it back to: the `callbackURL` it was given, with the one-time token.
   */
  const startGoogle = async (
    location: { assign: ReturnType<typeof vi.fn> },
    returnTo = '/account',
  ) => {
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ url: 'https://accounts.google.test/o' }), {
        status: 200,
      }),
    )
    // Never resolves: the page is on its way to Google.
    void signInWithGoogle(returnTo)
    await vi.waitFor(() => expect(location.assign).toHaveBeenCalled())
    location.assign.mockClear()
    const init = fetchMock.mock.calls
      .filter((call) => call[0] === '/api/auth/sign-in/social')
      .at(-1)?.[1]
    const { callbackURL } = JSON.parse(String(init?.body)) as {
      callbackURL: string
    }
    fetchMock.mockClear()
    return (token: string) => {
      const back = new URL(callbackURL)
      back.searchParams.set('neon_auth_session_verifier', token)
      return back.href
    }
  }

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
    // Not knowing is not "nobody": the question fails, so no page shows the signed-out views.
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await expect(fetchSession()).rejects.toBeInstanceOf(SessionUnknownError)
    answer(503, null)
    await expect(fetchSession()).rejects.toBeInstanceOf(SessionUnknownError)
    answer(401, null)
    expect(await fetchSession()).toBeNull()
    expect(ended).toHaveBeenCalledTimes(1)
  })

  it('first turns the token of a sign-in through Google into the session, once', async () => {
    const user = { id: 'u1', email: 'ann@example.com', name: 'Ann' }
    const location = stubTab('https://moveinly.test/account?next=%2Fprojects')
    const back = await startGoogle(location, '/account?next=%2Fprojects')
    expect(tabData.size).toBe(1)
    location.href = back('t1')
    answer(200, null)
    answer(200, { user, session: {} })
    expect(await fetchSession()).toEqual(user)
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/auth/get-session?neon_auth_session_verifier=t1',
      '/api/auth/get-session',
    ])
    expect(location.href).toBe('https://moveinly.test/account?next=%2Fprojects')
    // The mark of the started sign-in is spent with the token (the tab keeps only its visit).
    expect([...tabData.keys()]).toEqual(['moveinly:returned'])
    // The visit and the funnel's first steps, once the account is remembered (the server keeps
    // the first time).
    expect(vi.mocked(track).mock.calls).toEqual([
      ['returned'],
      ['signed_up'],
      ['email_confirmed'],
    ])

    answer(200, { user, session: {} })
    await fetchSession()
    expect(fetchMock).toHaveBeenCalledTimes(3)
    expect(fetchMock.mock.calls[2]?.[0]).toBe('/api/auth/get-session')
    expect(track).toHaveBeenCalledTimes(3)
  })

  // Security review of 2026-12-02, M2: a link with someone else's token must sign nobody in.
  it('never exchanges a token this tab did not go to Google for', async () => {
    const location = stubTab(
      'https://moveinly.test/projects?neon_auth_session_verifier=attacker',
    )
    // Were the token exchanged, the service would know the attacker from then on.
    const attacker = { id: 'u666', email: 'mallory@example.com', name: 'M' }
    let exchanged = false
    fetchMock.mockImplementation((input) => {
      if (String(input).includes('neon_auth_session_verifier')) exchanged = true
      const body = exchanged ? { user: attacker, session: {} } : null
      return Promise.resolve(
        new Response(JSON.stringify(body), { status: 200 }),
      )
    })
    expect(await fetchSession()).toBeNull()
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/auth/get-session',
    ])
    expect(location.href).toBe('https://moveinly.test/projects')
    expect(takeRedirectFailure()).toBe('failed')
  })

  // Review of the fix: a tab that went to Google and came back without signing in (or a copy of
  // it) still holds the mark; a token from a link does not carry the trip's own state.
  it('never exchanges a token that does not carry the state of this trip', async () => {
    const location = stubTab('https://moveinly.test/account')
    const back = await startGoogle(location)
    const withState = new URL(back('attacker'))
    const withoutState = new URL(withState)
    withoutState.searchParams.delete('gs')
    location.href = withoutState.href
    answer(200, null)
    expect(await fetchSession()).toBeNull()
    expect(location.href).toBe('https://moveinly.test/account')
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/auth/get-session',
    ])
    expect(takeRedirectFailure()).toBe('failed')

    const again = await startGoogle(location)
    const otherState = new URL(again('attacker'))
    otherState.searchParams.set('gs', '0'.repeat(32))
    location.href = otherState.href
    answer(200, null)
    expect(await fetchSession()).toBeNull()
    expect(location.href).toBe('https://moveinly.test/account')

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/auth/get-session',
    ])
    expect(takeRedirectFailure()).toBe('failed')
  })

  it('never exchanges a token once ten minutes have passed since going to Google', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-02T10:00:00Z'))
    const location = stubTab('https://moveinly.test/account')
    const back = await startGoogle(location)
    vi.setSystemTime(new Date('2026-12-02T10:10:01Z'))
    location.href = back('t1')
    answer(200, null)
    expect(await fetchSession()).toBeNull()
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/auth/get-session',
    ])
    expect(location.href).toBe('https://moveinly.test/account')
    expect(takeRedirectFailure()).toBe('failed')
    expect(tabData.size).toBe(0)
  })

  it('takes one token for one trip to Google', async () => {
    const location = stubTab('https://moveinly.test/account')
    const back = await startGoogle(location)
    location.href = back('t1')
    answer(200, {})
    answer(200, null)
    await fetchSession()
    expect(location.href).toBe('https://moveinly.test/account')
    // The same tab later opens a link with another token: the trip is over.
    location.href = back('t2')
    answer(200, null)
    await fetchSession()
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/auth/get-session?neon_auth_session_verifier=t1',
      '/api/auth/get-session',
      '/api/auth/get-session',
    ])
    expect(takeRedirectFailure()).toBe('failed')
  })

  it('ends the trip when Google sends the person back with an error', async () => {
    const location = stubTab('https://moveinly.test/account')
    const back = await startGoogle(location)
    location.href = 'https://moveinly.test/account?error=access_denied'
    expect(takeRedirectFailure()).toBe('failed')
    location.href = back('t1')
    answer(200, null)
    await fetchSession()
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/auth/get-session',
    ])
  })

  it('counts a signed-in visit once per tab, and no sign-up without a trip to Google', async () => {
    const user = { id: 'u1', email: 'a@b', name: 'A' }
    answer(200, { user, session: {} })
    await fetchSession()
    answer(200, { user, session: {} })
    await fetchSession()
    expect(vi.mocked(track).mock.calls).toEqual([['returned']])
  })

  it('counts no visit when nobody is signed in, or the service cannot say', async () => {
    answer(200, null)
    await fetchSession()
    rememberAccount(storage, { id: 'u1', email: 'a@b', name: 'A' })
    answer(503, null)
    expect(await fetchSession()).toMatchObject({ id: 'u1' })
    expect(track).not.toHaveBeenCalled()
  })

  it('makes a question asked while the token is being exchanged wait for it', async () => {
    const user = { id: 'u1', email: 'ann@example.com', name: 'Ann' }
    // The same person was signed in here before, and comes back through Google.
    data.set('moveinly:account', JSON.stringify(user))
    const location = stubTab('https://moveinly.test/account')
    const back = await startGoogle(location)
    location.href = back('t1')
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
    const location = stubTab('https://moveinly.test/account')
    const backFromGoogle = async (token: string) => {
      const back = await startGoogle(location)
      location.href = back(token)
    }

    await backFromGoogle('t1')
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    answer(200, null)
    expect(await fetchSession()).toBeNull()
    expect(takeRedirectFailure()).toBe('failed')
    // Said once.
    expect(takeRedirectFailure()).toBeNull()

    await backFromGoogle('t2')
    answer(500, null)
    answer(200, null)
    await fetchSession()
    expect(takeRedirectFailure()).toBe('failed')

    // An exchange that worked says nothing.
    await backFromGoogle('t3')
    answer(200, {})
    answer(200, null)
    await fetchSession()
    expect(takeRedirectFailure()).toBeNull()
  })

  it('does not leave for Google when this tab cannot keep the mark', async () => {
    const location = stubTab('https://moveinly.test/account')
    vi.stubGlobal('window', {
      localStorage: storage,
      get sessionStorage(): Storage {
        throw new DOMException('denied', 'SecurityError')
      },
      location,
    })
    expect(await signInWithGoogle('/account')).toBe('no-tab-storage')

    vi.stubGlobal('window', {
      localStorage: storage,
      sessionStorage: {
        ...tabStorage,
        setItem: () => {
          throw new DOMException('full', 'QuotaExceededError')
        },
      },
      location,
    })
    expect(await signInWithGoogle('/account')).toBe('no-tab-storage')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(location.assign).not.toHaveBeenCalled()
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

describe('retrySession', () => {
  it('asks once more when the session is unknown, and not for anything else', () => {
    expect(retrySession(0, new SessionUnknownError())).toBe(true)
    expect(retrySession(1, new SessionUnknownError())).toBe(false)
    expect(retrySession(0, new Error('other'))).toBe(false)
  })
})

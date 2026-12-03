// Who is signed in, and signing in and out. The browser talks to the app's own `/api/auth/*`,
// which passes everything on to the auth service (see src/server/auth.ts).
import { z } from 'zod'
import { noteReturned } from '#/features/events/returned'
import { track } from '#/features/events/track'
import {
  GOOGLE_STATE_PARAM,
  dropGoogleSignIn,
  markGoogleSignIn,
  takeGoogleSignIn,
} from './googleSignInState'
import {
  forgetAccount,
  rememberAccount,
  rememberedAccount,
} from './rememberedAccount'
import { sessionEnded } from './sessionEndedHandler'

export interface SessionUser {
  id: string
  name: string
  email: string
}

export const SESSION_QUERY_KEY = ['session'] as const

/** Why signing in or creating an account did not work, in terms the form can explain. */
export type AuthFailure =
  | 'wrong-credentials'
  | 'email-taken'
  | 'weak-password'
  | 'invalid-email'
  /** The account exists, but its e-mail address has not been confirmed with the code yet. */
  | 'email-not-verified'
  /** The code from the e-mail is wrong, or too old. */
  | 'wrong-code'
  /** The check that a person is at the form did not pass, or has not finished yet. */
  | 'not-checked'
  /** Too many attempts in a short time. */
  | 'slow-down'
  /** This tab cannot keep the mark of a trip to Google (`sessionStorage` is blocked or full). */
  | 'no-tab-storage'
  /** The service did not answer, or answered something else. */
  | 'unavailable'

/** What an answer of the auth service means for the form. `status` 0 stands for "no answer". */
export function authFailureOf(status: number, code: unknown): AuthFailure {
  const text = typeof code === 'string' ? code : ''
  if (status === 429 || /TOO_MANY/.test(text)) return 'slow-down'
  if (/CAPTCHA/.test(text)) return 'not-checked'
  if (/EMAIL_NOT_VERIFIED/.test(text)) return 'email-not-verified'
  if (/OTP/.test(text)) return 'wrong-code'
  if (/ALREADY_EXISTS/.test(text)) return 'email-taken'
  if (/PASSWORD_TOO_(SHORT|LONG)|WEAK_PASSWORD/.test(text))
    return 'weak-password'
  if (
    /INVALID_EMAIL_OR_PASSWORD|INVALID_PASSWORD|USER_NOT_FOUND|CREDENTIAL/.test(
      text,
    )
  )
    return 'wrong-credentials'
  if (/INVALID_EMAIL/.test(text)) return 'invalid-email'
  if (status === 401) return 'wrong-credentials'
  return 'unavailable'
}

/** `proof` is the Turnstile token, for the requests the server guards with it. */
async function post(
  path: string,
  body: unknown,
  proof?: string | null,
): Promise<AuthFailure | null> {
  let answer: Response
  try {
    answer = await fetch(`/api/auth/${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(proof ? { 'x-turnstile-token': proof } : {}),
      },
      body: JSON.stringify(body),
    })
  } catch {
    return 'unavailable'
  }
  if (answer.ok) return null
  const details: unknown = await answer.json().catch(() => null)
  return authFailureOf(
    answer.status,
    (details as { code?: unknown } | null)?.code,
  )
}

/**
 * What the auth service said about who is signed in. "nobody" is only the service's own answer;
 * "unknown" is everything else (no network, a timeout, an error, an answer that does not read),
 * so a person who was signed in is not taken for signed out while offline.
 */
export type SessionAnswer =
  { kind: 'user'; user: SessionUser } | { kind: 'nobody' } | { kind: 'unknown' }

const sessionBodySchema = z.union([
  z.null(),
  z.object({
    user: z
      .object({
        id: z.string(),
        email: z.string(),
        name: z.string().optional(),
      })
      .nullish(),
  }),
])

/** Reads an answer of `get-session`: 200 with a user, 200 with no user or 401 (nobody), anything else (unknown). */
export function sessionAnswerOf(status: number, body: unknown): SessionAnswer {
  if (status === 401) return { kind: 'nobody' }
  if (status !== 200) return { kind: 'unknown' }
  const parsed = sessionBodySchema.safeParse(body)
  if (!parsed.success) return { kind: 'unknown' }
  const user = parsed.data?.user
  return user
    ? {
        kind: 'user',
        user: { id: user.id, email: user.email, name: user.name ?? '' },
      }
    : { kind: 'nobody' }
}

/** Asks the auth service who is signed in. Never throws: a failed request is "unknown". */
export async function readSession(): Promise<SessionAnswer> {
  let answer: Response
  try {
    answer = await fetch('/api/auth/get-session')
  } catch {
    return { kind: 'unknown' }
  }
  if (answer.status === 401) return { kind: 'nobody' }
  try {
    return sessionAnswerOf(answer.status, await answer.json())
  } catch {
    // A body that is not JSON (a proxy's error page) says nothing about the session.
    return { kind: 'unknown' }
  }
}

// Kept in a module of its own, without dependencies, so that the root route can set it cheaply.
export { setSessionEndedHandler } from './sessionEndedHandler'

/** `localStorage`, or null where there is none or it is blocked (it then acts as empty). */
function browserStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

/** This tab's `sessionStorage`, or null where there is none or it is blocked. */
function tabStorage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage
  } catch {
    return null
  }
}

/** The auth service could not be asked, and this browser remembers no account to go on with. */
export class SessionUnknownError extends Error {
  constructor() {
    super('Who is signed in is not known: the auth service did not answer')
    this.name = 'SessionUnknownError'
  }
}

/**
 * The `retry` of every query of `SESSION_QUERY_KEY`: an unknown session is asked once more (a
 * second later) before the page says it could not be checked; nothing else is retried.
 */
export const retrySession = (failureCount: number, error: unknown) =>
  error instanceof SessionUnknownError && failureCount < 1

/**
 * The signed-in user, or null for nobody. When the service cannot be asked, the account this
 * browser last saw: an offline person keeps their plans; with none, `SessionUnknownError`.
 * Back from Google, the one-time token in the address becomes the session first, and a question
 * asked while that exchange is under way waits for it (else it would hear "nobody" and could take
 * the remembered account's projects away just before the same person is signed in). This is the
 * one function behind `SESSION_QUERY_KEY`: a query runs the function of whichever of its
 * observers asks first (the account link, say), so every one of them must do the same.
 */
export async function fetchSession(): Promise<SessionUser | null> {
  startRedirectSignIn()
  if (exchanging) await exchanging
  const storage = browserStorage()
  const answer = await readSession()
  if (answer.kind === 'user') {
    exchangeFailed = false
    if (storage) rememberAccount(storage, answer.user)
    // A signed-in visit, for the funnel: once per tab session, on whichever page first asks.
    noteReturned(tabStorage(), answer.user.id, track)
    if (exchanged) {
      // Back from Google signed in: a new account's first sign-in (Google has confirmed its
      // address). For an account that was there already, the server keeps the first time only.
      exchanged = false
      track('signed_up')
      track('email_confirmed')
    }
    return answer.user
  }
  const remembered = storage ? rememberedAccount(storage) : null
  if (answer.kind === 'unknown') {
    if (remembered) return remembered
    // Nobody to fall back on: not known is not "nobody", so the question fails (bug 8 of the
    // states audit of 2026-12-02): pages show a skeleton, then an error, never the signed-out views.
    throw new SessionUnknownError()
  }
  // The exchange made no session after all: nothing to count later.
  exchanged = false
  if (remembered && storage) {
    // Forgotten before the handler runs, so two questions at once tell the end only once.
    forgetAccount(storage)
    try {
      await sessionEnded(remembered.id)
    } catch {
      // What could not be tidied up stays in the browser, held for that account and hidden.
    }
  }
  return null
}

/** Signs in. An account whose address is not confirmed gets a fresh code sent (by the server) and fails with 'email-not-verified'. */
export const signIn = (email: string, password: string, proof: string | null) =>
  post('sign-in/email', { email, password }, proof)

/**
 * Creates an account. The address has to be confirmed before the account can be used: the
 * server sends a code to it right away (see `verifyEmail`).
 */
export const signUp = (
  name: string,
  email: string,
  password: string,
  proof: string | null,
) => post('sign-up/email', { name, email, password }, proof)

/** Sends a new code to an address that is waiting to be confirmed. */
export const sendVerificationCode = (email: string, proof: string | null) =>
  post(
    'email-otp/send-verification-otp',
    { email, type: 'email-verification' },
    proof,
  )

/** Confirms an address with the code from the e-mail. That also signs the user in. */
export const verifyEmail = (email: string, code: string) =>
  post('email-otp/verify-email', { email, otp: code.trim() })

export const signOut = () => post('sign-out', {})

/**
 * Why a sign-in through another site did not work, read from the address the user was sent
 * back to (`?error=...`), or a token from it that could not be exchanged (`fetchSession`); null
 * when there is no such note. The note is taken out of the address; each is told once.
 */
export function takeRedirectFailure(): 'not-linked' | 'failed' | null {
  const url = new URL(window.location.href)
  const error = url.searchParams.get('error')
  if (error === null) {
    // Back from Google with a token that could not be exchanged: said like an `?error=`.
    const failed = exchangeFailed
    exchangeFailed = false
    return failed ? 'failed' : null
  }
  url.searchParams.delete('error')
  window.history.replaceState(window.history.state, '', url)
  // The trip to Google is over: a token that turns up later is not from it.
  const storage = tabStorage()
  if (storage) dropGoogleSignIn(storage)
  // There is an account with this address already, and it has not confirmed the address:
  // the service will not let a Google sign-in into it.
  return error === 'account_not_linked' ? 'not-linked' : 'failed'
}

/** The name of the address parameter the auth service adds when it sends the user back after Google. */
const VERIFIER_PARAM = 'neon_auth_session_verifier'

/**
 * Starts signing in with Google: the browser leaves for Google and comes back to `returnTo`
 * (a path of this app) with the trip's state added (`gs`). Resolves only when it could not be
 * started.
 */
export async function signInWithGoogle(returnTo: string): Promise<AuthFailure> {
  // Only a tab that went to Google takes a token on the way back, and only with this trip's
  // state in the address (`startRedirectSignIn`). Without the tab's storage that cannot be
  // checked, so the trip does not start.
  const storage = tabStorage()
  let state: string
  try {
    if (!storage) return 'no-tab-storage'
    state = markGoogleSignIn(storage, Date.now())
  } catch {
    return 'no-tab-storage'
  }
  const callback = new URL(returnTo, window.location.origin)
  callback.searchParams.set(GOOGLE_STATE_PARAM, state)
  try {
    const answer = await fetch('/api/auth/sign-in/social', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ provider: 'google', callbackURL: callback.href }),
    })
    const details: unknown = await answer.json().catch(() => null)
    const url = (details as { url?: unknown } | null)?.url
    if (answer.ok && typeof url === 'string') {
      window.location.assign(url)
      // The page is on its way out; nothing more happens here.
      return await new Promise<AuthFailure>(() => {})
    }
    return authFailureOf(
      answer.status,
      (details as { code?: unknown } | null)?.code,
    )
  } catch {
    return 'unavailable'
  }
}

/** The exchange of a one-time token from another site, while it is under way. */
let exchanging: Promise<void> | null = null
/** The last exchange did not work, and nobody has been signed in since: the form says so once. */
let exchangeFailed = false
/** The last exchange worked, and the session it made has not been read yet. */
let exchanged = false

/**
 * Starts finishing a sign-in that went through another site: the auth service sends the user back
 * with a one-time token in the address, which is exchanged for the session cookie (`exchanging`
 * until that is done). The token is taken out of the address at once, so it is spent only once.
 * It is exchanged only when this tab left for Google in the last ten minutes and the address
 * carries that trip's state (`gs`, `takeGoogleSignIn`):
 * a link with someone else's token (login CSRF, security review of 2026-12-02, M2) signs nobody
 * in and is told like a failed sign-in.
 */
function startRedirectSignIn(): void {
  if (typeof window === 'undefined') return
  const url = new URL(window.location.href)
  const verifier = url.searchParams.get(VERIFIER_PARAM)
  const state = url.searchParams.get(GOOGLE_STATE_PARAM)
  if (verifier === null && state === null) return
  url.searchParams.delete(VERIFIER_PARAM)
  url.searchParams.delete(GOOGLE_STATE_PARAM)
  window.history.replaceState(window.history.state, '', url)
  if (verifier === null) return
  const storage = tabStorage()
  if (!storage || !takeGoogleSignIn(storage, Date.now(), state)) {
    exchangeFailed = true
    return
  }
  exchanging = exchangeToken(verifier).finally(() => {
    exchanging = null
  })
}

async function exchangeToken(verifier: string): Promise<void> {
  try {
    const answer = await fetch(
      `/api/auth/get-session?${VERIFIER_PARAM}=${encodeURIComponent(verifier)}`,
    )
    exchangeFailed = !answer.ok
    exchanged = answer.ok
  } catch {
    // The question that follows shows whether anyone is signed in; the form says what happened.
    exchangeFailed = true
  }
}

/** Sends a code for setting a new password to the address, if an account has it. */
export const requestPasswordReset = (email: string, proof: string | null) =>
  post('forget-password/email-otp', { email }, proof)

/** Sets a new password with the code from the e-mail. */
export const resetPassword = (email: string, code: string, password: string) =>
  post('email-otp/reset-password', { email, otp: code.trim(), password })

/** Deletes the signed-in account at the auth service. The projects in the account are removed separately, first. */
export const deleteAccount = () => post('delete-user', {})

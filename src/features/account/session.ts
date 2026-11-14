// Who is signed in, and signing in and out. The browser talks to the app's own `/api/auth/*`,
// which passes everything on to the auth service (see src/server/auth.ts).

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

/** The signed-in user, or null. Null also when the service cannot be reached: the app then works as without an account. */
export async function fetchSession(): Promise<SessionUser | null> {
  try {
    const answer = await fetch('/api/auth/get-session')
    if (!answer.ok) return null
    const session: unknown = await answer.json()
    const user = (session as { user?: Partial<SessionUser> } | null)?.user
    return typeof user?.id === 'string' && typeof user.email === 'string'
      ? { id: user.id, email: user.email, name: user.name ?? '' }
      : null
  } catch {
    return null
  }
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
 * back to (`?error=...`); null when there is no such note. The note is taken out of the address.
 */
export function takeRedirectFailure(): 'not-linked' | 'failed' | null {
  const url = new URL(window.location.href)
  const error = url.searchParams.get('error')
  if (error === null) return null
  url.searchParams.delete('error')
  window.history.replaceState(window.history.state, '', url)
  // There is an account with this address already, and it has not confirmed the address:
  // the service will not let a Google sign-in into it.
  return error === 'account_not_linked' ? 'not-linked' : 'failed'
}

/** The name of the address parameter the auth service adds when it sends the user back after Google. */
const VERIFIER_PARAM = 'neon_auth_session_verifier'

/**
 * Starts signing in with Google: the browser leaves for Google and comes back to `returnTo`
 * (a path of this app). Resolves only when it could not be started.
 */
export async function signInWithGoogle(returnTo: string): Promise<AuthFailure> {
  try {
    const answer = await fetch('/api/auth/sign-in/social', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        provider: 'google',
        callbackURL: new URL(returnTo, window.location.origin).href,
      }),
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

/**
 * Finishes a sign-in that went through another site: the auth service sends the user back with
 * a one-time token in the address, which is exchanged here for the session cookie. True when
 * there was such a token (whether or not the exchange worked); the token is taken out of the address.
 */
export async function completeRedirectSignIn(): Promise<boolean> {
  const url = new URL(window.location.href)
  const verifier = url.searchParams.get(VERIFIER_PARAM)
  if (verifier === null) return false
  try {
    await fetch(
      `/api/auth/get-session?${VERIFIER_PARAM}=${encodeURIComponent(verifier)}`,
    )
  } catch {
    // The session query that follows shows whether anyone is signed in.
  }
  url.searchParams.delete(VERIFIER_PARAM)
  window.history.replaceState(window.history.state, '', url)
  return true
}

/** Sends a code for setting a new password to the address, if an account has it. */
export const requestPasswordReset = (email: string, proof: string | null) =>
  post('forget-password/email-otp', { email }, proof)

/** Sets a new password with the code from the e-mail. */
export const resetPassword = (email: string, code: string, password: string) =>
  post('email-otp/reset-password', { email, otp: code.trim(), password })

/** Deletes the signed-in account at the auth service. The projects in the account are removed separately, first. */
export const deleteAccount = () => post('delete-user', {})

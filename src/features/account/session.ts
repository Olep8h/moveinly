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
  /** Too many attempts in a short time. */
  | 'slow-down'
  /** The service did not answer, or answered something else. */
  | 'unavailable'

/** What an answer of the auth service means for the form. `status` 0 stands for "no answer". */
export function authFailureOf(status: number, code: unknown): AuthFailure {
  const text = typeof code === 'string' ? code : ''
  if (status === 429) return 'slow-down'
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

async function post(path: string, body: unknown): Promise<AuthFailure | null> {
  let answer: Response
  try {
    answer = await fetch(`/api/auth/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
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

export const signIn = (email: string, password: string) =>
  post('sign-in/email', { email, password })

export const signUp = (name: string, email: string, password: string) =>
  post('sign-up/email', { name, email, password })

export const signOut = () => post('sign-out', {})

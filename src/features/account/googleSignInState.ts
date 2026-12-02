// The mark that this tab started a sign-in with Google (security review of 2026-12-02, M2).
// Back from Google, the one-time token in the address is exchanged only when the tab holds a
// fresh mark, so a link carrying someone else's token signs nobody in. The mark lives in
// `sessionStorage`: the trip to Google and back is a chain of redirects in the same tab, and
// another tab (a link opened from an e-mail) does not share it.
import { z } from 'zod'

export const GOOGLE_SIGN_IN_KEY = 'moveinly:google-sign-in'
/** How long after "Continue with Google" a token is still taken. */
export const GOOGLE_SIGN_IN_TTL_MS = 10 * 60 * 1000

type TabStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

const markSchema = z.object({
  state: z.string().regex(/^[0-9a-f]{32}$/),
  startedAt: z.number().int(),
})

/** 128 random bits as hex. */
function randomState(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(
    '',
  )
}

/** Notes that this tab is leaving for Google now. */
export function markGoogleSignIn(storage: TabStorage, now: number): void {
  storage.setItem(
    GOOGLE_SIGN_IN_KEY,
    JSON.stringify({ state: randomState(), startedAt: now }),
  )
}

/**
 * Whether this tab went to Google in the last ten minutes. The mark is removed either way: it
 * is good for one token.
 */
export function takeGoogleSignIn(storage: TabStorage, now: number): boolean {
  const stored = storage.getItem(GOOGLE_SIGN_IN_KEY)
  storage.removeItem(GOOGLE_SIGN_IN_KEY)
  if (stored === null) return false
  let parsed: unknown
  try {
    parsed = JSON.parse(stored)
  } catch {
    return false
  }
  const mark = markSchema.safeParse(parsed)
  if (!mark.success) return false
  const age = now - mark.data.startedAt
  return age >= 0 && age <= GOOGLE_SIGN_IN_TTL_MS
}

/** Forgets a started sign-in (Google sent the person back with an error). */
export function dropGoogleSignIn(storage: TabStorage): void {
  storage.removeItem(GOOGLE_SIGN_IN_KEY)
}

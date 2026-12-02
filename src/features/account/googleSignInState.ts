// The mark that this tab started a sign-in with Google (security review of 2026-12-02, M2).
// The mark is a random state and the time it was made. The state also rides in the address
// Google's trip comes back to (`gs`, next to `next` and `keep=taste`); back from Google, the
// one-time token in the address is exchanged only when that `gs` equals the state this tab holds
// and the mark is fresh. A link carrying someone else's token cannot carry this tab's state, so it
// signs nobody in, also in a tab that went to Google and came back without signing in, or a copy
// of such a tab. The mark lives in `sessionStorage`: the trip to Google and back is a chain of
// redirects in the same tab, and another tab (a link opened from an e-mail) does not share it.
import { z } from 'zod'

export const GOOGLE_SIGN_IN_KEY = 'moveinly:google-sign-in'
/** The address parameter that carries the state through the trip to Google. */
export const GOOGLE_STATE_PARAM = 'gs'
/** How long after "Continue with Google" a token is still taken. */
export const GOOGLE_SIGN_IN_TTL_MS = 10 * 60 * 1000

type TabStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/**
 * The mark as stored. `state` is what binds the token to this tab: it is sent along as `gs` and
 * must come back unchanged, so a token the tab did not ask for (a link from someone else, or an
 * earlier trip) is refused. `startedAt` bounds how long the trip may take.
 */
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

/**
 * Notes that this tab is leaving for Google now, and gives the state to send along. Throws when
 * the storage refuses the write.
 */
export function markGoogleSignIn(storage: TabStorage, now: number): string {
  const state = randomState()
  storage.setItem(GOOGLE_SIGN_IN_KEY, JSON.stringify({ state, startedAt: now }))
  return state
}

/**
 * Whether this tab went to Google in the last ten minutes on the trip that came back with
 * `state`. The mark is removed either way: it is good for one token.
 */
export function takeGoogleSignIn(
  storage: TabStorage,
  now: number,
  state: string | null,
): boolean {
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
  if (!mark.success || state !== mark.data.state) return false
  const age = now - mark.data.startedAt
  return age >= 0 && age <= GOOGLE_SIGN_IN_TTL_MS
}

/** Forgets a started sign-in (Google sent the person back with an error). */
export function dropGoogleSignIn(storage: TabStorage): void {
  storage.removeItem(GOOGLE_SIGN_IN_KEY)
}

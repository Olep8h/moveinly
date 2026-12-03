import { fetchSession } from '#/features/account/session'
import { accountSync } from './accountSync'
import type { PushOutcome } from './sync'

/** Who is signed in is asked once per page, then remembered for a while: an editor saves often. */
let session: { at: number; userId: string | null } | null = null
const SESSION_TTL_MS = 60_000

/** Forgets who was signed in: called when someone signs in or out. */
export function resetPushSession(): void {
  session = null
}

/** Sends a project to the account of whoever is signed in. Resolves to null when nobody is. */
export async function pushToAccount(id: string): Promise<PushOutcome | null> {
  if (!session || Date.now() - session.at > SESSION_TTL_MS) {
    // Not known who is signed in (and no account remembered): nothing is sent, and not
    // remembered either, so the next save asks again.
    const user = await fetchSession().catch(() => undefined)
    if (user === undefined) return null
    session = { at: Date.now(), userId: user?.id ?? null }
  }
  return session.userId ? accountSync(session.userId).push(id) : null
}

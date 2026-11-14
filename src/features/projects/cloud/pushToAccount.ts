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

/** Brings in what the account has, before an editor opens a project. Gives up after a moment: the editor must open. */
export async function pullBeforeOpening(): Promise<void> {
  const pull = (async () => {
    if (!session || Date.now() - session.at > SESSION_TTL_MS)
      session = { at: Date.now(), userId: (await fetchSession())?.id ?? null }
    if (session.userId) await accountSync(session.userId).pull()
  })().catch(() => {})
  await Promise.race([
    pull,
    new Promise((resolve) => setTimeout(resolve, 2500)),
  ])
}

/** Sends a project to the account of whoever is signed in. Resolves to null when nobody is. */
export async function pushToAccount(id: string): Promise<PushOutcome | null> {
  if (!session || Date.now() - session.at > SESSION_TTL_MS)
    session = { at: Date.now(), userId: (await fetchSession())?.id ?? null }
  return session.userId ? accountSync(session.userId).push(id) : null
}

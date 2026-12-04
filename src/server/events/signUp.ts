// The funnel's `signed_up`, written by the auth gate when the service takes a sign-up (owner,
// 2026-12-04): the moment the account is made, apart from `email_confirmed` later. The account
// has no session before its address is confirmed, so the browser cannot name it; one never
// confirmed loses this event after `UNCONFIRMED_SIGN_UP_KEPT_DAYS` (the nightly job).
import { getDb } from '#/server/db'
import { recordEvent } from './store'
import type { ProjectsDb } from '#/server/projects/store'

export async function noteSignUp(
  userId: string,
  deps: { db: ProjectsDb | null; now: Date } = { db: getDb(), now: new Date() },
): Promise<void> {
  if (!deps.db) return
  await recordEvent(deps.db, userId, 'signed_up', deps.now)
}

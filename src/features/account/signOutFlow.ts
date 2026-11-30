// Signing out takes the account's projects out of this browser, and never work the account does
// not have yet: that is named, and the person decides.
// Design: docs/superpowers/specs/2026-11-30-projects-under-account-design.md ("Signing out")
import type { ProjectSync } from '#/features/projects/cloud/sync'

/** What signing out needs: the account's sync, and the two steps of leaving it. */
export interface SignOutWork {
  sync: Pick<ProjectSync, 'pushAll' | 'unsentProjects' | 'removeFromBrowser'>
  /** Forgets the account this browser remembers (see `rememberedAccount`). */
  forgetAccount: () => void
  /** Remembers it again: the sign-out did not go through. */
  rememberAccount: () => void
  /** The sign-out request; true when it went through. */
  signOut: () => Promise<boolean>
}

export type SignOutResult =
  | { kind: 'signed-out' }
  /** The sign-out request did not go through: still signed in. */
  | { kind: 'failed' }
  /** Projects the account does not have yet are in this browser: the person is asked. */
  | { kind: 'ask'; unsent: string[] }

/** Whether signing out can go on, or the person is asked first. */
export function signOutStep(unsent: ReadonlyArray<string>): 'sign-out' | 'ask' {
  return unsent.length === 0 ? 'sign-out' : 'ask'
}

/**
 * Sends what can be sent, then signs out when the account has everything; otherwise names what
 * it does not have, and nothing leaves this browser until the person answers. Also "Try again".
 */
export async function startSignOut(work: SignOutWork): Promise<SignOutResult> {
  // Whatever did not reach the account is counted as unsent below: the outcome adds nothing.
  await work.sync.pushAll()
  const unsent = await work.sync.unsentProjects()
  if (signOutStep(unsent) === 'ask') return { kind: 'ask', unsent }
  return { kind: await finishSignOut(work) }
}

/**
 * Signs out: takes what the account has out of this browser, then forgets the account and sends
 * the sign-out request. What the account does not have stays the account's, hidden from anyone
 * else, until it signs in here again. The account is forgotten before the request, so that the
 * session's end is not taken for one that happened elsewhere.
 */
export async function finishSignOut(
  work: SignOutWork,
): Promise<'signed-out' | 'failed'> {
  await work.sync.removeFromBrowser({ keepUnsent: true })
  work.forgetAccount()
  if (await work.signOut()) return 'signed-out'
  // Still signed in: offline, this browser must go on as this account.
  work.rememberAccount()
  return 'failed'
}

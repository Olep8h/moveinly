// Signing out takes the account's projects out of this browser, and never work the account does
// not have yet: that is named, and the person decides.
// Design: docs/superpowers/specs/2026-11-30-projects-under-account-design.md ("Signing out")
import type { ProjectSync } from '#/features/projects/cloud/sync'

/** What signing out needs: the account's sync, and the two steps of leaving it. */
export interface SignOutWork {
  sync: Pick<ProjectSync, 'pushAll' | 'unsentProjects' | 'removeFromBrowser'>
  /** Forgets the account this browser remembers (see `rememberedAccount`). */
  forgetAccount: () => void
  /** Removes the account's kept pictures of plan readings ("Plan from a picture"). */
  removePictures: () => Promise<void>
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
 * Signs out: sends the sign-out request first, while the account is still remembered; only once
 * it went through does what the account has leave this browser, and then the account is
 * forgotten. A failed request removes nothing: the person is still signed in (offline, say).
 * What the account does not have stays the account's, hidden from anyone else, until it signs in
 * here again. Should the page stop between the request and the removal, or the removal fail, the
 * account is still remembered: the next session check finds its session ended and removes the
 * same way (`handleSessionEnded`).
 */
export async function finishSignOut(
  work: SignOutWork,
): Promise<'signed-out' | 'failed'> {
  if (!(await work.signOut())) return 'failed'
  try {
    await work.sync.removeFromBrowser({ keepUnsent: true })
    await work.removePictures()
    work.forgetAccount()
  } catch {
    // Signed out all the same; the ended-session check tidies up from the remembered account.
  }
  return 'signed-out'
}

/** The projects the account does not have yet, as the person is asked about them. */
export interface UnsentList<TProject> {
  /** Those that could be read, to be named. */
  projects: TProject[]
  /** Those that could not be read back (gone meanwhile, or the storage failed): counted, not dropped. */
  unnamed: number
}

/** Reads back the unsent projects by id; one that cannot be read is counted as unnamed. */
export async function unsentListOf<TProject>(
  ids: ReadonlyArray<string>,
  read: (id: string) => Promise<TProject | null>,
): Promise<UnsentList<TProject>> {
  const projects: TProject[] = []
  for (const project of await Promise.all(
    ids.map((id) => read(id).catch(() => null)),
  ))
    if (project !== null) projects.push(project)
  return { projects, unnamed: ids.length - projects.length }
}

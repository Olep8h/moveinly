// Which projects a screen may show: only those of the account that is signed in.
// Design: docs/superpowers/specs/2026-11-30-projects-under-account-design.md
import type { SessionUser } from '#/features/account/session'
import type { ProjectRepository } from './repository'

export type OwnedStorage =
  /** Not known yet who is signed in. */
  | { state: 'pending' }
  /**
   * The auth service could not be asked and this browser remembers no account: not known
   * whether anyone is signed in. Not "signed out": the page says it could not check.
   */
  | { state: 'unknown' }
  /** Nobody is: no project is shown or opened. */
  | { state: 'signed-out' }
  | { state: 'ready'; user: SessionUser; repository: ProjectRepository }

/** The projects a screen works on, from who is signed in. `repositoryOf` gives an account's own projects. */
export function ownedStorageOf(
  session: {
    isPending: boolean
    isUnknown?: boolean
    user: SessionUser | null
  },
  repositoryOf: (ownerId: string) => ProjectRepository,
): OwnedStorage {
  if (session.user)
    return {
      state: 'ready',
      user: session.user,
      repository: repositoryOf(session.user.id),
    }
  if (session.isPending) return { state: 'pending' }
  return session.isUnknown ? { state: 'unknown' } : { state: 'signed-out' }
}

/** The projects of the account that is signed in: what a screen gets once it is known. */
export type ReadyStorage = Extract<OwnedStorage, { state: 'ready' }>

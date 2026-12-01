// Which projects a screen may show: only those of the account that is signed in.
// Design: docs/superpowers/specs/2026-11-30-projects-under-account-design.md
import type { SessionUser } from '#/features/account/session'
import type { ProjectRepository } from './repository'

export type OwnedStorage =
  /** Not known yet who is signed in. */
  | { state: 'pending' }
  /** Nobody is: no project is shown or opened. */
  | { state: 'signed-out' }
  | { state: 'ready'; user: SessionUser; repository: ProjectRepository }

/** The projects a screen works on, from who is signed in. `repositoryOf` gives an account's own projects. */
export function ownedStorageOf(
  session: { isPending: boolean; user: SessionUser | null },
  repositoryOf: (ownerId: string) => ProjectRepository,
): OwnedStorage {
  if (session.user)
    return {
      state: 'ready',
      user: session.user,
      repository: repositoryOf(session.user.id),
    }
  return session.isPending ? { state: 'pending' } : { state: 'signed-out' }
}

/** The projects of the account that is signed in: what a screen gets once it is known. */
export type ReadyStorage = Extract<OwnedStorage, { state: 'ready' }>

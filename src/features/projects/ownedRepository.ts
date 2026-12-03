// The projects of one account in this browser. A project belongs to the account its sync state
// names (`SyncState.ownerId`), or to nobody when it has none (made before projects lived in an
// account). Whoever is signed in sees, opens and changes their own projects only, so a project
// can never be shown to, or sent into, the wrong account.
// Design: docs/superpowers/specs/2026-11-30-projects-under-account-design.md
import { track } from '#/features/events/track'
import type { SyncState, SyncStateStore } from './cloud/sync'
import type { ProjectRepository, StoredProject } from './repository'

/** Thrown for a change to a project of another account, or of nobody. */
export class NotThisAccountError extends Error {
  constructor() {
    super('not this account')
    this.name = 'NotThisAccountError'
  }
}

/** The state of a project that has belonged to an account from its first moment, and was never sent. */
const ownerState = (id: string, ownerId: string): SyncState => ({
  id,
  ownerId,
  revision: null,
  syncedUpdatedAt: null,
  syncedName: null,
})

export function ownedRepository(
  base: ProjectRepository,
  states: SyncStateStore,
  ownerId: string,
): ProjectRepository {
  const isOwn = async (id: string) =>
    (await states.get(id))?.ownerId === ownerId

  /**
   * A write may go to the account's own project, or to an id this browser does not hold at all
   * (a project the sync takes in, or one deleted under an open editor). Never to anyone else's.
   */
  const mayWrite = async (id: string): Promise<'own' | 'new'> => {
    const state = await states.get(id)
    if (state?.ownerId === ownerId) return 'own'
    if (!state && (await base.getRaw(id)) === null) return 'new'
    throw new NotThisAccountError()
  }

  /** Writes the owner state unless the project has one (the sync may have written its own meanwhile). */
  const claim = async (id: string) => {
    if (!(await states.get(id))) await states.put(ownerState(id, ownerId))
  }

  return {
    list: async () => {
      const own = new Set(
        (await states.all())
          .filter((state) => state.ownerId === ownerId && !state.removed)
          .map((state) => state.id),
      )
      return (await base.list()).filter((project) => own.has(project.id))
    },

    get: async (id) => ((await isOwn(id)) ? base.get(id) : null),

    getRaw: async (id) => ((await isOwn(id)) ? base.getRaw(id) : null),

    create: async (input) => {
      const project = await base.create(input)
      await states.put(ownerState(project.id, ownerId))
      // Every way a person makes one: "New project", the first at /editor, an import, "Put on a plan".
      track('project_created')
      return project
    },

    save: async (project) => {
      const kind = await mayWrite(project.id)
      // Deleted here (in another tab) while an editor had it open, and the server not told yet:
      // the editor's save brings it back as a new project of this account. The state goes first,
      // so the project is never here without one (the sync would tell the server of the
      // deletion and drop a state still marked removed, leaving the project nobody's).
      if (kind === 'own' && (await states.get(project.id))?.removed)
        await states.put(ownerState(project.id, ownerId))
      await base.save(project)
      // Stored again after it was deleted (by the sync, or a sign-out in another tab) while an
      // editor had it open: it stays this account's, held here until it is sent.
      if (kind === 'new') await claim(project.id)
    },

    replaceIfUnchanged: async (project, expectedUpdatedAt) => {
      // A new id is the sync taking in the server's project: it writes the state itself.
      await mayWrite(project.id)
      return base.replaceIfUnchanged(project, expectedUpdatedAt)
    },

    rename: async (id, name) => {
      if (!(await isOwn(id))) throw new NotThisAccountError()
      await base.rename(id, name)
    },

    duplicate: async (id, name) => {
      // Nothing of another account to copy: as with `get`, it is not there for this one.
      if (!(await isOwn(id))) return null
      const copy = await base.duplicate(id, name)
      if (copy) await states.put(ownerState(copy.id, ownerId))
      return copy
    },

    remove: async (id) => {
      await mayWrite(id)
      await base.remove(id)
    },

    sweepImages: (olderThan, keep) => base.sweepImages(olderThan, keep),
  }
}

/** Projects in this browser that belong to no account: they reach one only when the person says so. */
export async function projectsOfNobody(
  base: ProjectRepository,
  states: SyncStateStore,
): Promise<StoredProject[]> {
  const held = new Set((await states.all()).map((state) => state.id))
  return (await base.list()).filter((project) => !held.has(project.id))
}

/** Makes projects of nobody the account's. A project that already belongs to an account is left as it is. */
export async function claimProjects(
  states: SyncStateStore,
  ids: ReadonlyArray<string>,
  ownerId: string,
): Promise<void> {
  for (const id of ids)
    if (!(await states.get(id))) await states.put(ownerState(id, ownerId))
}

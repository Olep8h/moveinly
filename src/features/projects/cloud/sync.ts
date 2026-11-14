// Keeping the projects in the browser database and the projects of the account in step.
// The browser database stays the place the editor reads and writes; this module sends what
// changed to the server and brings in what changed elsewhere. It never overwrites silently:
// when both sides changed, the project is marked as in conflict and the user decides.
// Design: docs/superpowers/specs/2026-11-14-phase-2-projects-in-the-cloud-design.md
import type { CloudProject, PutResult } from '#/server/projects/store'
import type { ProjectRepository } from '../repository'

/** The account's projects, as the server offers them. Calls reject when the server cannot be reached. */
export interface RemoteProjects {
  list: () => Promise<CloudProject[]>
  put: (input: {
    id: string
    name: string
    plan: unknown
    baseRevision: number | null
  }) => Promise<PutResult>
  remove: (id: string) => Promise<boolean>
}

/** Why a project and the server disagree. */
export type SyncConflict =
  /** It was changed here and on another device. */
  | { kind: 'changed'; theirs: CloudProject }
  /** It was changed here and deleted on another device. */
  | { kind: 'deleted' }

/** What this browser knows about a project's copy on the server. A project without one has never been sent. */
export interface SyncState {
  id: string
  /** The server revision this browser last had; null before the first accepted write. */
  revision: number | null
  /** What the local project looked like at that moment: anything else means there is something to send. */
  syncedUpdatedAt: number | null
  syncedName: string | null
  conflict?: SyncConflict
  /** The server refused the project for a reason that sending again will not cure. */
  problem?: 'limit' | 'invalid' | 'too-large'
  /** Deleted here; the server has not been told yet. */
  removed?: boolean
}

export interface SyncStateStore {
  get: (id: string) => Promise<SyncState | undefined>
  put: (state: SyncState) => Promise<void>
  delete: (id: string) => Promise<void>
  all: () => Promise<SyncState[]>
}

/** Sync states kept in memory: for tests, and for a session that should forget. */
export function createMemorySyncStateStore(): SyncStateStore {
  const states = new Map<string, SyncState>()
  return {
    get: (id) => Promise.resolve(states.get(id)),
    put: (state) => {
      states.set(state.id, state)
      return Promise.resolve()
    },
    delete: (id) => {
      states.delete(id)
      return Promise.resolve()
    },
    all: () => Promise.resolve([...states.values()]),
  }
}

export type SyncStatus =
  /** Only in this browser so far. */
  | 'local'
  | 'synced'
  /** Changed here, not yet on the server. */
  | 'pending'
  | 'conflict'
  | 'problem'

export type PushOutcome =
  | 'synced'
  | 'conflict'
  | 'problem'
  /** The server could not be reached: the project stays pending. */
  | 'offline'
  | 'nothing-to-send'

export interface ProjectSync {
  /** Sends one project if it has changed since the server last had it. */
  push: (id: string) => Promise<PushOutcome>
  /** Sends every project that has something to send. Resolves to false when the server could not be reached. */
  pushAll: () => Promise<boolean>
  /**
   * Brings in what changed on the server, then sends what changed here. Projects changed on
   * both sides are marked as in conflict. Resolves to false when the server could not be reached.
   */
  pull: () => Promise<boolean>
  /** Deletes a project here and, as soon as the server can be reached, there. */
  remove: (id: string) => Promise<void>
  /**
   * Settles a conflict: take the server's version, or keep this browser's version as a copy
   * under a new id (the original then becomes the server's version, or goes if it was deleted there).
   */
  resolve: (
    id: string,
    choice: 'take-theirs' | 'keep-mine-as-copy',
  ) => Promise<void>
  statusOf: (id: string) => Promise<SyncStatus>
  conflictOf: (id: string) => Promise<SyncConflict | null>
}

export function createProjectSync(options: {
  local: ProjectRepository
  remote: RemoteProjects
  states: SyncStateStore
  newId: () => string
  /** The name of the copy kept when a conflict is settled that way. */
  copyName: (name: string) => string
}): ProjectSync {
  const { local, remote, states } = options

  /** Writes the server's version over the local one and remembers it as in step. */
  const adopt = async (theirs: CloudProject) => {
    await local.save({
      id: theirs.id,
      name: theirs.name,
      createdAt: theirs.createdAt,
      plan: theirs.plan,
    })
    const stored = await local.get(theirs.id)
    await states.put({
      id: theirs.id,
      revision: theirs.revision,
      syncedUpdatedAt: stored?.updatedAt ?? null,
      syncedName: theirs.name,
    })
  }

  const isDirty = (
    project: { name: string; updatedAt: number },
    state: SyncState | undefined,
  ) =>
    !state ||
    state.revision === null ||
    state.syncedUpdatedAt !== project.updatedAt ||
    state.syncedName !== project.name

  const push: ProjectSync['push'] = async (id) => {
    const state = await states.get(id)
    if (state?.removed) return 'nothing-to-send'
    if (state?.conflict) return 'conflict'
    const project = await local.get(id)
    if (!project) return 'nothing-to-send'
    if (!isDirty(project, state)) return 'synced'
    const base: SyncState = state ?? {
      id,
      revision: null,
      syncedUpdatedAt: null,
      syncedName: null,
    }
    // A plan this browser cannot read is not sent: the server would refuse it too.
    if (project.plan === null) {
      await states.put({ ...base, problem: 'invalid' })
      return 'problem'
    }

    let result: PutResult
    try {
      result = await remote.put({
        id,
        name: project.name,
        plan: project.plan,
        baseRevision: base.revision,
      })
    } catch {
      return 'offline'
    }
    if (result.ok) {
      // What was sent is what is in step: a change made meanwhile still counts as one to send.
      await states.put({
        id,
        revision: result.project.revision,
        syncedUpdatedAt: project.updatedAt,
        syncedName: project.name,
      })
      return 'synced'
    }
    if (result.reason === 'conflict') {
      await states.put({
        ...base,
        problem: undefined,
        conflict: { kind: 'changed', theirs: result.current },
      })
      return 'conflict'
    }
    if (result.reason === 'not-found') {
      await states.put({
        ...base,
        problem: undefined,
        conflict: { kind: 'deleted' },
      })
      return 'conflict'
    }
    await states.put({ ...base, problem: result.reason })
    return 'problem'
  }

  const pushAll: ProjectSync['pushAll'] = async () => {
    // Deletions the server has not heard of go first: they make room under the limit.
    for (const state of await states.all()) {
      if (!state.removed) continue
      try {
        await remote.remove(state.id)
      } catch {
        return false
      }
      await states.delete(state.id)
    }
    for (const project of await local.list())
      if ((await push(project.id)) === 'offline') return false
    return true
  }

  const pull: ProjectSync['pull'] = async () => {
    let theirs: CloudProject[]
    try {
      theirs = await remote.list()
    } catch {
      return false
    }
    const onServer = new Set(theirs.map((project) => project.id))

    for (const remoteProject of theirs) {
      const state = await states.get(remoteProject.id)
      if (state?.removed || state?.conflict) continue
      const mine = await local.get(remoteProject.id)
      if (!mine) {
        await adopt(remoteProject)
        continue
      }
      const dirty = isDirty(mine, state)
      if (state?.revision === remoteProject.revision) continue
      const isSame =
        mine.name === remoteProject.name &&
        JSON.stringify(mine.plan) === JSON.stringify(remoteProject.plan)
      if (!dirty || isSame) await adopt(remoteProject)
      else
        await states.put({
          id: remoteProject.id,
          revision: state?.revision ?? null,
          syncedUpdatedAt: state?.syncedUpdatedAt ?? null,
          syncedName: state?.syncedName ?? null,
          conflict: { kind: 'changed', theirs: remoteProject },
        })
    }

    // What the server had and no longer has was deleted on another device.
    for (const state of await states.all()) {
      if (state.revision === null || state.removed || state.conflict) continue
      if (onServer.has(state.id)) continue
      const mine = await local.get(state.id)
      if (!mine) await states.delete(state.id)
      else if (isDirty(mine, state))
        await states.put({ ...state, conflict: { kind: 'deleted' } })
      else {
        await local.remove(state.id)
        await states.delete(state.id)
      }
    }
    return pushAll()
  }

  const remove: ProjectSync['remove'] = async (id) => {
    const state = await states.get(id)
    await local.remove(id)
    if (!state || state.revision === null) {
      await states.delete(id)
      return
    }
    await states.put({ ...state, conflict: undefined, removed: true })
    try {
      await remote.remove(id)
      await states.delete(id)
    } catch {
      // Stays marked: the next sync tells the server.
    }
  }

  const resolve: ProjectSync['resolve'] = async (id, choice) => {
    const state = await states.get(id)
    if (!state?.conflict) return
    const mine = await local.get(id)
    if (choice === 'keep-mine-as-copy' && mine && mine.plan !== null) {
      // A new project of its own: it is sent to the server as one on the next push.
      await local.save({
        id: options.newId(),
        name: options.copyName(mine.name),
        createdAt: mine.createdAt,
        plan: mine.plan,
      })
    }
    if (state.conflict.kind === 'changed') await adopt(state.conflict.theirs)
    else {
      await local.remove(id)
      await states.delete(id)
    }
  }

  return {
    push,
    pushAll,
    pull,
    remove,
    resolve,
    statusOf: async (id) => {
      const state = await states.get(id)
      if (!state) return 'local'
      if (state.conflict) return 'conflict'
      if (state.problem) return 'problem'
      const project = await local.get(id)
      return project && !isDirty(project, state) ? 'synced' : 'pending'
    },
    conflictOf: async (id) => (await states.get(id))?.conflict ?? null,
  }
}

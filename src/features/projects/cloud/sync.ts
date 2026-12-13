// Keeping the projects in the browser database and the projects of the account in step.
// The browser database stays the place the editor reads and writes; this module sends what
// changed to the server and brings in what changed elsewhere. It never overwrites silently:
// when both sides changed, the project is marked as in conflict and the user decides.
// Design: docs/superpowers/specs/2026-11-14-phase-2-projects-in-the-cloud-design.md
import { parsePlan } from '#/domain'
import type {
  CloudProject,
  CloudProjectSummary,
  PutResult,
  RemoveResult,
} from '#/server/projects/store'
import type { PlanDocument } from '#/domain'
import { NotThisAccountError } from '../ownedRepository'
import type { ProjectRepository, StoredProject } from '../repository'
import type { ImageSync } from './imageSync'

/** The account's projects, as the server offers them. Calls reject when the server cannot be reached. */
export interface RemoteProjects {
  /** Every project of the account, deleted ones included, without plans. */
  list: () => Promise<CloudProjectSummary[]>
  get: (id: string) => Promise<CloudProject | null>
  put: (input: {
    id: string
    name: string
    plan: unknown
    baseRevision: number | null
  }) => Promise<PutResult>
  remove: (id: string, baseRevision: number) => Promise<RemoveResult>
}

/** Why a project and the server disagree. */
export type SyncConflict =
  /** It was changed here and on another device. */
  | { kind: 'changed' }
  /** It was changed here and deleted on another device. */
  | { kind: 'deleted' }

/** What this browser knows about a project's copy on the server. A project without one has never been sent. */
export interface SyncState {
  id: string
  /** The account the copy is in. States of another account are never acted on. */
  ownerId: string
  /** The server revision this browser last had; null before the first accepted write. */
  revision: number | null
  /** What the local project looked like at that moment: anything else means there is something to send. */
  syncedUpdatedAt: number | null
  syncedName: string | null
  conflict?: SyncConflict
  /**
   * Something sending again will not cure: the account is full, the server refuses the plan,
   * or the server's copy cannot be read by this version of the app.
   */
  problem?: 'limit' | 'invalid' | 'too-large' | 'unreadable'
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
  /** The plan is in the account as it is here; its plan image is only in this browser. */
  | 'image-here'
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

export type SyncOutcome =
  | 'done'
  /** The server could not be reached for some of it; the rest was done. */
  | 'offline'

/**
 * How a pull went. 'offline' means the account's projects could not all be brought in, so what
 * this browser has may not be all the account has; 'not-sent' means they all are here, but some
 * of this browser's changes could not be sent.
 */
export type PullOutcome = 'done' | 'not-sent' | 'offline'

export interface ProjectSync {
  /** Sends one project if it has changed since the server last had it. */
  push: (id: string) => Promise<PushOutcome>
  /** Sends every project that has something to send, and every deletion. */
  pushAll: () => Promise<SyncOutcome>
  /**
   * Brings in what changed on the server, then sends what changed here. Projects changed on
   * both sides are marked as in conflict.
   */
  pull: (options?: {
    /**
     * Told once the account's projects have been taken in, before anything is sent: true when
     * every one of them is here (none unreachable, none this app cannot read).
     */
    onTakenIn?: (isComplete: boolean) => void
  }) => Promise<PullOutcome>
  /** Takes in the account's projects without sending anything; true when every one of them is here. */
  bringIn: () => Promise<boolean>
  /** Deletes a project here and, as soon as the server can be reached, there. */
  remove: (id: string) => Promise<void>
  /**
   * Settles a conflict: take the server's version, or keep this browser's version as a copy
   * (the original then becomes the server's version, or goes if it was deleted there).
   * False when it could not be done: no conflict, the server out of reach, or nothing to copy.
   */
  resolve: (
    id: string,
    choice: 'take-theirs' | 'keep-mine-as-copy',
  ) => Promise<boolean>
  statusOf: (id: string) => Promise<SyncStatus>
  conflictOf: (id: string) => Promise<SyncConflict | null>
  /**
   * Takes the account's projects out of this browser (the account keeps them): those in step
   * with the server go, with what this browser knew of them. `unsent` names the rest (changed
   * here, never sent, in conflict, with a problem, with unsaved work, or open in an editor):
   * they stay, still the account's and hidden from anyone else, unless `keepUnsent` is false.
   * Needs no network.
   */
  removeFromBrowser: (options: {
    keepUnsent: boolean
  }) => Promise<{ removed: string[]; unsent: string[] }>
  /**
   * The account's projects that `removeFromBrowser` would keep as unsent, without removing
   * anything: signing out asks about them first. Needs no network.
   */
  unsentProjects: () => Promise<string[]>
}

/** JSON with the keys of every object in order: two equal documents give equal text, whoever wrote them. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) =>
    inner !== null && typeof inner === 'object' && !Array.isArray(inner)
      ? Object.fromEntries(
          Object.entries(inner).sort(([a], [b]) =>
            a < b ? -1 : a > b ? 1 : 0,
          ),
        )
      : inner,
  )
}

export function createProjectSync(options: {
  /** The account that is signed in. */
  ownerId: string
  /**
   * This account's projects in the browser (`ownedRepository`): the sync never sees, sends or
   * fetches over a project of another account or of nobody.
   */
  local: ProjectRepository
  remote: RemoteProjects
  states: SyncStateStore
  /**
   * Plan images of the account. A plan travels with the reference to its image, so the image
   * is sent before the plan and fetched before the server's plan is taken in. Without it,
   * plans are sent as they are and images stay where they were added.
   */
  images?: ImageSync
  /** The name of the copy kept when a conflict is settled that way. */
  copyName: (name: string) => string
  /**
   * True while an editor has the project open, in this tab or another: its plan is then not
   * replaced underneath it.
   */
  isOpen?: (id: string) => boolean | Promise<boolean>
  /** True when unsaved work for the project is put aside (a page that was left mid-edit). */
  hasUnsavedWork?: (id: string) => boolean
  /** Drops the unsaved work put aside for a project that is removed from this browser. */
  forgetUnsavedWork?: (id: string) => void
  /** Called after a project was replaced by the server's version, or removed because the server said so. */
  onChanged?: (id: string) => void
  /** Runs a piece of work while no other tab runs one (Web Locks in the browser). */
  withLock?: <T>(work: () => Promise<T>) => Promise<T>
}): ProjectSync {
  const { ownerId, local, remote, states, images } = options
  const isOpen = options.isOpen ?? (() => false)
  const hasUnsavedWork = options.hasUnsavedWork ?? (() => false)

  // One piece of sync at a time: two at once would see each other's writes as someone else's.
  let tail: Promise<unknown> = Promise.resolve()
  const exclusive = <T>(work: () => Promise<T>): Promise<T> => {
    const run = tail.then(() =>
      options.withLock ? options.withLock(work) : work(),
    )
    tail = run.catch(() => undefined)
    return run
  }

  /**
   * This account's state of a project. States of another account are never read for a
   * decision: for this account such a project is simply not there.
   */
  const ownState = async (id: string) => {
    const state = await states.get(id)
    return state?.ownerId === ownerId ? state : undefined
  }
  /** True when the id is held for another account. */
  const isOthers = async (id: string) => {
    const state = await states.get(id)
    return state !== undefined && state.ownerId !== ownerId
  }

  const isDirty = (
    project: { id: string; name: string; updatedAt: number },
    state: SyncState | undefined,
  ) =>
    !state ||
    state.revision === null ||
    state.syncedUpdatedAt !== project.updatedAt ||
    state.syncedName !== project.name ||
    hasUnsavedWork(project.id)

  const isSameContent = (mine: StoredProject, theirs: CloudProject) =>
    mine.plan !== null &&
    mine.name === theirs.name &&
    canonical(mine.plan) === canonical(parsePlan(theirs.plan))

  const blank = (id: string): SyncState => ({
    id,
    ownerId,
    revision: null,
    syncedUpdatedAt: null,
    syncedName: null,
  })

  /**
   * A deletion is done (the server was told, or never had the project): its state goes, unless
   * the project is here again (an editor in another tab saved it meanwhile). Then it stays this
   * account's, as a new project to send: a project here without a state would be nobody's.
   */
  const settleRemoval = async (id: string) => {
    if (await local.get(id)) await states.put(blank(id))
    else await states.delete(id)
  }

  /** True when the plan image of a local project has not reached the account yet. */
  const hasUnsentImage = async (project: StoredProject | null) => {
    const imageId = project?.plan?.underlay?.imageId
    return (
      imageId !== undefined &&
      images !== undefined &&
      !(await images.isSettled(imageId))
    )
  }

  /**
   * Brings the plan image of the server's version into this browser. False when the server
   * could not be reached for it: the version is then not taken in yet. An image the server
   * does not have is no reason to wait. Throws when the plan cannot be read.
   */
  const fetchImageOf = async (theirs: CloudProject): Promise<boolean> => {
    const imageId = parsePlan(theirs.plan).underlay?.imageId
    if (imageId === undefined || !images) return true
    return (await images.fetch(imageId)) !== 'offline'
  }

  /**
   * Writes the server's version over the local one, if the local one is still what the caller
   * looked at (`mine`), and remembers it as in step. Its plan image must be here already (see
   * `fetchImageOf`). False when the local copy changed in the meantime: nothing is written then.
   */
  const adopt = async (
    theirs: CloudProject,
    mine: StoredProject | null,
    /** The plan image of the local copy, to keep when the server's version has none. */
    keptUnderlay?: PlanDocument['underlay'],
  ): Promise<boolean> => {
    const plan = parsePlan(theirs.plan)
    const isKept = keptUnderlay !== undefined && plan.underlay === undefined
    const written = await local.replaceIfUnchanged(
      {
        id: theirs.id,
        name: theirs.name,
        createdAt: mine?.createdAt ?? theirs.createdAt,
        plan: isKept ? { ...plan, underlay: keptUnderlay } : plan,
      },
      mine?.updatedAt ?? null,
    )
    if (written === null) return false
    await states.put({
      ...blank(theirs.id),
      revision: theirs.revision,
      // With an image of its own kept, what is here is not what the server has: it is sent next.
      syncedUpdatedAt: isKept ? null : written,
      syncedName: theirs.name,
    })
    options.onChanged?.(theirs.id)
    return true
  }

  const pushOne = async (id: string): Promise<PushOutcome> => {
    if (await isOthers(id)) return 'nothing-to-send'
    const state = await ownState(id)
    if (state?.removed) return 'nothing-to-send'
    if (state?.conflict) return 'conflict'
    const project = await local.get(id)
    if (!project) return 'nothing-to-send'
    if (!isDirty(project, state) && !(await hasUnsentImage(project)))
      return 'synced'
    const base = state ?? blank(id)
    // A plan this browser cannot read is not sent: the server would refuse it too.
    if (project.plan === null) {
      await states.put({ ...base, problem: 'invalid' })
      return 'problem'
    }

    // The image first, so that the plan does not get there before it. An image the server will
    // not have (not really an image, the account full, no storage) does not hold the plan back:
    // the plan matters more, and other devices open it without the image.
    const imageId = project.plan.underlay?.imageId
    if (imageId !== undefined && images) {
      const sent = await images.upload(imageId)
      if (sent === 'offline') return 'offline'
      // Only the image was left to send, and it could not go: the same plan is not sent again.
      if (sent === 'no-storage' && !isDirty(project, state)) return 'synced'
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
      // Deleted here while the answer was on its way: the server must hear of that next.
      if (!(await local.get(id)) || (await states.get(id))?.removed) {
        await states.put({
          ...blank(id),
          revision: result.project.revision,
          removed: true,
        })
        return 'nothing-to-send'
      }
      // What was sent is what is in step: a change made meanwhile still counts as one to send.
      await states.put({
        ...blank(id),
        revision: result.project.revision,
        syncedUpdatedAt: project.updatedAt,
        syncedName: project.name,
      })
      return 'synced'
    }
    if (result.reason === 'conflict') {
      // The server may simply have this very write already (its answer was lost last time).
      if (isSameContent(project, result.current)) {
        await states.put({
          ...blank(id),
          revision: result.current.revision,
          syncedUpdatedAt: project.updatedAt,
          syncedName: project.name,
        })
        return 'synced'
      }
      await states.put({
        ...base,
        problem: undefined,
        conflict: { kind: 'changed' },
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

  const pushEverything = async (): Promise<SyncOutcome> => {
    let wasOffline = false
    // Deletions the server has not heard of go first: they make room under the limit.
    for (const state of await states.all()) {
      if (!state.removed || state.ownerId !== ownerId) continue
      try {
        // Whatever the answer, there is nothing left to tell: a project changed elsewhere in
        // the meantime is not deleted by the server, and comes back with the next pull.
        if (state.revision !== null)
          await remote.remove(state.id, state.revision)
        await settleRemoval(state.id)
      } catch {
        wasOffline = true
      }
    }
    // One project that cannot be sent does not hold up the others. Only this account's are
    // listed: a project of nobody reaches an account only when the person moves it there.
    for (const project of await local.list())
      if ((await pushOne(project.id)) === 'offline') wasOffline = true
    return wasOffline ? 'offline' : 'done'
  }

  /**
   * Brings one project of the server's list in line. Throws when the server cannot be reached;
   * false when the account's copy cannot be taken in by this app (a newer app wrote it).
   */
  const pullOne = async (summary: CloudProjectSummary): Promise<boolean> => {
    const { id } = summary
    if (await isOthers(id)) return true
    const state = await ownState(id)
    if (state?.removed || state?.conflict) return true
    const mine = await local.get(id)

    if (summary.isDeleted) {
      // Deleted on another device. Only a project this browser had in step is let go of.
      if (!state || state.revision === null) return true
      if (!mine) await states.delete(id)
      else if (isDirty(mine, state) || (await isOpen(id)))
        await states.put({ ...state, conflict: { kind: 'deleted' } })
      else {
        await local.remove(id)
        await states.delete(id)
        options.onChanged?.(id)
      }
      return true
    }
    if (state?.revision === summary.revision) return true
    // Local projects that are gone without a note of it are not fetched again behind the user's back.
    if (!mine && state) return state.problem !== 'unreadable'

    const theirs = await remote.get(id)
    if (!theirs) return true
    const isMineDirty = mine !== null && isDirty(mine, state)
    // A plan image added before images travelled, on a project nobody has touched here since:
    // it is kept when the server's version (which has none) is taken in, and sent after it.
    const keptUnderlay =
      mine?.plan?.underlay && !isMineDirty && (await hasUnsentImage(mine))
        ? mine.plan.underlay
        : undefined
    let hasImage = true
    try {
      // Only a version that is about to be taken in needs its image here.
      if (!mine || (!isSameContent(mine, theirs) && !isMineDirty))
        hasImage = await fetchImageOf(theirs)
    } catch {
      await states.put({ ...(state ?? blank(id)), problem: 'unreadable' })
      return false
    }
    if (!hasImage) throw new Error('The plan image could not be fetched')
    try {
      if (!mine) await adopt(theirs, null)
      else if (isSameContent(mine, theirs))
        await states.put({
          ...blank(id),
          revision: theirs.revision,
          syncedUpdatedAt: mine.updatedAt,
          syncedName: mine.name,
        })
      else if (isMineDirty)
        await states.put({
          ...(state ?? blank(id)),
          problem: undefined,
          conflict: { kind: 'changed' },
        })
      // An open editor holds the plan in memory: replacing it underneath would be undone, silently,
      // by the editor's next save. Left as it is, that save meets the newer revision and is a conflict.
      else if (!(await isOpen(id))) await adopt(theirs, mine, keptUnderlay)
    } catch (error) {
      // The id is held here by a project of nobody: that one is not taken over, nor claimed.
      if (error instanceof NotThisAccountError) return true
      // The server's copy is not a plan this version of the app can read (a newer app wrote it).
      await states.put({ ...(state ?? blank(id)), problem: 'unreadable' })
      return false
    }
    return true
  }

  /**
   * Takes in what the account has. 'offline' when some of it could not be reached; 'incomplete'
   * when all was reached but a project could not be taken in (a newer app wrote it).
   */
  const takeIn = async (): Promise<'complete' | 'incomplete' | 'offline'> => {
    let summaries: CloudProjectSummary[]
    try {
      summaries = await remote.list()
    } catch {
      return 'offline'
    }
    let wasOffline = false
    let isComplete = true
    for (const summary of summaries) {
      try {
        if (!(await pullOne(summary))) isComplete = false
      } catch {
        wasOffline = true
      }
    }
    if (wasOffline) return 'offline'
    return isComplete ? 'complete' : 'incomplete'
  }

  /** Whether a project of this account is fully in the account: nothing here that the server lacks. */
  const isInStep = async (project: StoredProject, state: SyncState) =>
    !state.conflict &&
    !state.problem &&
    !isDirty(project, state) &&
    !(await hasUnsentImage(project)) &&
    // An editor holds its plan in memory, maybe ahead of what was sent.
    !(await isOpen(project.id))

  /**
   * This account's projects, each with whether the account has it as it is here. A deletion the
   * server has not heard of yet has no project here and is left out.
   */
  const ownProjectsInStep = async () => {
    const result: Array<{
      state: SyncState
      project: StoredProject | null
      inStep: boolean
    }> = []
    for (const state of await states.all()) {
      if (state.ownerId !== ownerId || state.removed) continue
      const project = await local.get(state.id)
      // A state whose project is gone holds nothing to keep.
      const inStep = !project || (await isInStep(project, state))
      result.push({ state, project, inStep })
    }
    return result
  }

  return {
    push: (id) => exclusive(() => pushOne(id)),

    pushAll: () => exclusive(pushEverything),

    pull: (pullOptions) =>
      exclusive(async (): Promise<PullOutcome> => {
        const taken = await takeIn()
        pullOptions?.onTakenIn?.(taken === 'complete')
        const sent = await pushEverything()
        if (taken === 'offline') return 'offline'
        return sent === 'offline' ? 'not-sent' : 'done'
      }),

    bringIn: () => exclusive(async () => (await takeIn()) === 'complete'),

    remove: (id) =>
      exclusive(async () => {
        if (await isOthers(id)) throw new NotThisAccountError()
        const state = await ownState(id)
        // Refuses a project of nobody.
        await local.remove(id)
        // One the server never had: there is nobody to tell.
        if (!state || state.revision === null) {
          if (state) await settleRemoval(id)
          return
        }
        await states.put({ ...state, conflict: undefined, removed: true })
        try {
          await remote.remove(id, state.revision)
          await settleRemoval(id)
        } catch {
          // Stays marked: the next sync tells the server.
        }
      }),

    resolve: (id, choice) =>
      exclusive(async () => {
        const state = await ownState(id)
        if (!state?.conflict) return false
        const mine = await local.get(id)
        let theirs: CloudProject | null = null
        if (state.conflict.kind === 'changed') {
          // The server's version as it is now, not as it was when the conflict was noticed.
          try {
            theirs = await remote.get(id)
          } catch {
            return false
          }
        }
        // Before anything is copied or replaced: without the image of the server's version
        // nothing can be finished now, and a second try must not find a copy already made.
        if (theirs) {
          try {
            if (!(await fetchImageOf(theirs))) return false
          } catch {
            // Not a plan this version of the app can read: `adopt` below says so.
          }
        }
        if (choice === 'keep-mine-as-copy') {
          // Nothing readable to copy: the choice cannot be honoured, so nothing is touched.
          if (!mine || mine.plan === null) return false
          // A copy with its own plan image; it is sent to the server as a new project.
          const copy = await local.duplicate(id, options.copyName(mine.name))
          if (!copy) return false
        }
        if (theirs) {
          try {
            return await adopt(theirs, mine)
          } catch {
            await states.put({
              ...state,
              conflict: undefined,
              problem: 'unreadable',
            })
            return false
          }
        }
        // Deleted on the server (also when it went while the conflict was waiting).
        await local.remove(id)
        await states.delete(id)
        options.onChanged?.(id)
        return true
      }),

    statusOf: async (id) => {
      const state = await ownState(id)
      if (!state) return 'local'
      if (state.conflict) return 'conflict'
      if (state.problem) return 'problem'
      // The account's from its first moment, but not sent yet.
      if (state.revision === null) return 'local'
      const project = await local.get(id)
      if (!project || isDirty(project, state)) return 'pending'
      return (await hasUnsentImage(project)) ? 'image-here' : 'synced'
    },

    conflictOf: async (id) => (await ownState(id))?.conflict ?? null,

    removeFromBrowser: ({ keepUnsent }) =>
      exclusive(async () => {
        const removed: string[] = []
        const unsent: string[] = []
        // A deletion the server has not heard of yet has no project here: it stays, and is told
        // the next time the account syncs here (or goes with an account that is gone).
        if (!keepUnsent) {
          for (const state of await states.all()) {
            if (state.ownerId === ownerId && state.removed)
              await states.delete(state.id)
          }
        }
        for (const { state, project, inStep } of await ownProjectsInStep()) {
          if (!inStep) unsent.push(state.id)
          if (!inStep && keepUnsent) continue
          // The project before its state: a state left without its project only keeps this
          // browser from fetching it again, while a project left without its state would be
          // nobody's.
          if (project) await local.remove(state.id)
          await states.delete(state.id)
          options.forgetUnsavedWork?.(state.id)
          removed.push(state.id)
        }
        return { removed, unsent }
      }),

    unsentProjects: () =>
      exclusive(async () =>
        (await ownProjectsInStep())
          .filter(({ inStep }) => !inStep)
          .map(({ state }) => state.id),
      ),
  }
}

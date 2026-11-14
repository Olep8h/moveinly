// The sync of the signed-in account for this page: one engine per account, over the browser
// database and the app's own server.
import { m } from '#/paraglide/messages'
import { browserStorage } from '../browserStorage'
import { createPendingSaves } from '../pendingSave'
import { createDexieSyncStateStore } from './dexieSyncStateStore'
import { remoteProjects } from './remote'
import { createProjectSync } from './sync'
import type { ProjectSync } from './sync'

/** Projects an editor on this page has open: their plans are not replaced underneath it. */
const openProjects = new Set<string>()

/** Marks a project as open in an editor. Returns the way to unmark it. */
export function markProjectOpen(id: string): () => void {
  openProjects.add(id)
  return () => openProjects.delete(id)
}

let current: { ownerId: string; sync: ProjectSync } | null = null

/** The sync engine for an account. Browser only. */
export function accountSync(ownerId: string): ProjectSync {
  if (current?.ownerId === ownerId) return current.sync
  const { repository, database } = browserStorage()
  const pending = createPendingSaves(window.localStorage)
  const sync = createProjectSync({
    ownerId,
    local: repository,
    remote: remoteProjects,
    states: createDexieSyncStateStore(database),
    copyName: (name) => m.projects_copy_name({ name }),
    isOpen: (id) => openProjects.has(id),
    hasUnsavedWork: (id) => pending.has(id),
    // One tab at a time: two would take each other's writes for someone else's.
    withLock: (work) =>
      'locks' in navigator
        ? navigator.locks.request('moveinly-sync', work)
        : work(),
  })
  current = { ownerId, sync }
  return sync
}

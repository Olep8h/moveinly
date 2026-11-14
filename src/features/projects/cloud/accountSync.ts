// The sync of the signed-in account for this page: one engine per account, over the browser
// database and the app's own server.
import { m } from '#/paraglide/messages'
import { browserStorage } from '../browserStorage'
import { createPendingSaves } from '../pendingSave'
import { readImageSize } from '#/features/editor/underlay/imageStore'
import { createDexieSyncStateStore } from './dexieSyncStateStore'
import { createImageSync } from './imageSync'
import { remoteImagesOf } from './remoteImages'
import { remoteProjectsOf } from './remote'
import { createProjectSync } from './sync'
import type { ProjectSync } from './sync'

/** Projects an editor on this page has open: their plans are not replaced underneath it. */
const openProjects = new Set<string>()

/** Marks a project as open in an editor. Returns the way to unmark it. */
export function markProjectOpen(id: string): () => void {
  openProjects.add(id)
  return () => openProjects.delete(id)
}

/** The name of the lock an editor holds on its project while it is open (see ProjectEditor). */
export const projectLockName = (id: string) => `moveinly-project-${id}`

/** True while an editor has the project open, in this tab or in another one. */
async function isProjectOpen(id: string): Promise<boolean> {
  if (openProjects.has(id)) return true
  if (!('locks' in navigator)) return false
  const { held } = await navigator.locks.query()
  return (held ?? []).some((lock) => lock.name === projectLockName(id))
}

let current: { ownerId: string; sync: ProjectSync } | null = null

/** Forgets the engine of whoever was signed in: called when someone signs in or out. */
export function resetAccountSync(): void {
  current = null
}

/**
 * Deletes a project in this browser when nobody is signed in. If the project is in an account,
 * that is noted, so that the account hears of the deletion the next time its owner syncs here.
 */
export async function removeProjectSignedOut(id: string): Promise<void> {
  const { repository, database } = browserStorage()
  const states = createDexieSyncStateStore(database)
  const state = await states.get(id)
  await repository.remove(id)
  if (state && state.revision !== null)
    await states.put({ ...state, conflict: undefined, removed: true })
  else if (state) await states.delete(id)
}

/** The sync engine for an account. Browser only. */
export function accountSync(ownerId: string): ProjectSync {
  if (current?.ownerId === ownerId) return current.sync
  const { repository, database } = browserStorage()
  const pending = createPendingSaves(window.localStorage)
  const sync = createProjectSync({
    ownerId,
    local: repository,
    remote: remoteProjectsOf(ownerId).remote,
    states: createDexieSyncStateStore(database),
    images: createImageSync({
      ownerId,
      database,
      remote: remoteImagesOf(ownerId),
      readSize: readImageSize,
    }),
    copyName: (name) => m.projects_copy_name({ name }),
    isOpen: (id) => isProjectOpen(id),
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

// The sync of the signed-in account for this page: one engine per account, over the browser
// database and the app's own server.
import { m } from '#/paraglide/messages'
import { browserStorage } from '../browserStorage'
import { ownedRepository } from '../ownedRepository'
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
  const sync = createAccountSync(ownerId)
  current = { ownerId, sync }
  return sync
}

/** A new engine for an account, over this browser's database and the app's own server. */
function createAccountSync(ownerId: string): ProjectSync {
  const { repository, database } = browserStorage()
  const pending = createPendingSaves(window.localStorage)
  const states = createDexieSyncStateStore(database)
  return createProjectSync({
    ownerId,
    // The engine works on this account's projects only: nobody's and other accounts' stay out of it.
    local: ownedRepository(repository, states, ownerId),
    remote: remoteProjectsOf(ownerId).remote,
    states,
    images: createImageSync({
      ownerId,
      database,
      remote: remoteImagesOf(ownerId),
      readSize: readImageSize,
    }),
    copyName: (name) => m.projects_copy_name({ name }),
    isOpen: (id) => isProjectOpen(id),
    hasUnsavedWork: (id) => pending.has(id),
    forgetUnsavedWork: (id) => pending.clear(id),
    // One tab at a time: two would take each other's writes for someone else's.
    withLock: (work) =>
      'locks' in navigator
        ? navigator.locks.request('moveinly-sync', work)
        : work(),
  })
}

/**
 * Takes an account's projects that are fully in the account out of this browser, without the
 * network: for a session that ended without our sign-out (it expired, or the person signed out
 * elsewhere). Resolves to the ids kept because the account does not have them yet; they stay
 * the account's, hidden, until it signs in here again.
 */
export async function removeOwnerProjectsOffline(
  ownerId: string,
): Promise<string[]> {
  // The page's engine when it is this account's, so the removal waits for its sync to finish.
  const sync =
    current?.ownerId === ownerId ? current.sync : createAccountSync(ownerId)
  const { unsent } = await sync.removeFromBrowser({ keepUnsent: true })
  return unsent
}

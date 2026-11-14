import { createProjectDatabase } from './database'
import { createDexieImageStore } from './dexieImageStore'
import { createDexieRepository } from './dexieRepository'
import { pendingImageIds } from './pendingSave'
import type { UnderlayImageStore } from '#/features/editor/underlay/imageStore'
import type { ProjectDatabase } from './database'
import type { ProjectRepository } from './repository'

export interface ProjectStorage {
  repository: ProjectRepository
  images: UnderlayImageStore
  /** The database itself, for what lives beside the projects (sync states). */
  database: ProjectDatabase
}

/** An image nothing points at is kept this long: long enough for any open editor to have saved its plan. */
const IMAGE_GRACE_MS = 60 * 60 * 1000

let storage: ProjectStorage | null = null

/**
 * The projects and plan images kept in this browser. One database connection per page.
 * Browser only: call it from effects, event handlers and client-only components.
 */
export function browserStorage(): ProjectStorage {
  if (!storage) {
    const database = createProjectDatabase()
    storage = {
      repository: createDexieRepository(database),
      images: createDexieImageStore(database),
      database,
    }
    // Plan images that were replaced or removed are let go of, not deleted on the spot (the stored plan
    // may still need them until it is saved again). Tidy up the ones nothing has pointed at for a while.
    void storage.repository
      .sweepImages(
        Date.now() - IMAGE_GRACE_MS,
        pendingImageIds(window.localStorage),
      )
      .catch(() => {})
  }
  return storage
}

/**
 * Asks the browser not to evict this site's data when the disk runs low.
 * Browsers grant or refuse this silently; either way saving goes on.
 */
export function requestPersistentStorage(): void {
  // Not there in every browser, nor on pages served without HTTPS.
  if (!('storage' in navigator) || !('persist' in navigator.storage)) return
  void navigator.storage.persist().catch(() => {})
}

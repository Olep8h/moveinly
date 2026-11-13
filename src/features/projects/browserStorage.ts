import { createProjectDatabase } from './database'
import { createDexieImageStore } from './dexieImageStore'
import { createDexieRepository } from './dexieRepository'
import type { UnderlayImageStore } from '#/features/editor/underlay/imageStore'
import type { ProjectRepository } from './repository'

export interface ProjectStorage {
  repository: ProjectRepository
  images: UnderlayImageStore
}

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
    }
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

import { liveQuery } from 'dexie'
import type { ProjectDatabase } from '../database'
import type { SyncState, SyncStateStore } from './sync'

/** Sync states in the browser database, beside the projects they are about. */
export function createDexieSyncStateStore(
  database: ProjectDatabase,
): SyncStateStore {
  return {
    get: (id) => database.sync.get(id),
    put: async (state) => {
      await database.sync.put(state)
    },
    delete: (id) => database.sync.delete(id),
    all: () => database.sync.toArray(),
  }
}

/**
 * Tells what is known about a project's copy on the server, now and after every change of it,
 * whoever made it (the editor's own push after a save, a sync, another tab). A state that cannot
 * be read is told as none. Returns the way to stop.
 */
export function watchSyncState(
  database: ProjectDatabase,
  id: string,
  onState: (state: SyncState | undefined) => void,
): () => void {
  const subscription = liveQuery(() => database.sync.get(id)).subscribe({
    next: onState,
    error: () => onState(undefined),
  })
  return () => subscription.unsubscribe()
}

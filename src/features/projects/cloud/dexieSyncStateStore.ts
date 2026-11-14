import type { ProjectDatabase } from '../database'
import type { SyncStateStore } from './sync'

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

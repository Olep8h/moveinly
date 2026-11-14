// A safety net under autosave. Writing to IndexedDB is asynchronous, and a write started while
// the page is being closed or reloaded may never finish. `localStorage` writes at once, so the
// last unsaved state of a project is put there on the way out and picked up when the project
// is opened again.
import { PlanParseError, parsePlan } from '#/domain'
import type { PlanDocument } from '#/domain'

const KEY_PREFIX = 'moveinly:pending:'

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export interface PendingSnapshot {
  name: string
  plan: PlanDocument
}

export function createPendingSaves(storage: KeyValueStorage) {
  const clear = (projectId: string) => {
    try {
      storage.removeItem(KEY_PREFIX + projectId)
    } catch {
      // Storage is blocked: there is nothing to clear either.
    }
  }

  return {
    /** Puts the state of a project aside. `at` is when (milliseconds since the epoch). Never throws. */
    put(projectId: string, snapshot: PendingSnapshot & { at: number }) {
      try {
        storage.setItem(KEY_PREFIX + projectId, JSON.stringify(snapshot))
      } catch {
        // No room, or storage is blocked: the asynchronous save is all there is.
      }
    },

    /**
     * What was put aside for a project, if it is newer than the copy stored at `storedAt`
     * and still a valid plan. Whatever is there is removed.
     */
    take(projectId: string, storedAt: number): PendingSnapshot | null {
      let text: string | null
      try {
        text = storage.getItem(KEY_PREFIX + projectId)
      } catch {
        return null
      }
      if (text === null) return null
      clear(projectId)
      try {
        const value = JSON.parse(text) as Partial<
          PendingSnapshot & { at: number }
        >
        if (typeof value.at !== 'number' || value.at <= storedAt) return null
        if (typeof value.name !== 'string') return null
        return { name: value.name, plan: parsePlan(value.plan) }
      } catch (error) {
        if (error instanceof PlanParseError || error instanceof SyntaxError)
          return null
        throw error
      }
    },

    /** True when something is put aside for a project, whatever it is worth. */
    has(projectId: string): boolean {
      try {
        return storage.getItem(KEY_PREFIX + projectId) !== null
      } catch {
        return false
      }
    },

    clear,
  }
}

/**
 * The plan images that unsaved work put aside in this browser points at.
 * They must survive the sweep of unused images until that work is opened and saved.
 */
export function pendingImageIds(
  storage: Pick<Storage, 'length' | 'key' | 'getItem'>,
): string[] {
  const ids: string[] = []
  try {
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index)
      if (!key?.startsWith(KEY_PREFIX)) continue
      const value = JSON.parse(storage.getItem(key) ?? 'null') as {
        plan?: { underlay?: { imageId?: unknown } }
      } | null
      const imageId = value?.plan?.underlay?.imageId
      if (typeof imageId === 'string') ids.push(imageId)
    }
  } catch {
    // Storage is blocked or holds something else: nothing to keep on its account.
  }
  return ids
}

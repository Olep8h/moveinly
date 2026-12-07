// Generation objects in memory, for tests: each name gets its own storage and memory, and its
// `fetch` runs the object's logic (`answerRunObject`) as the real class does.
import { answerRunObject } from '../runObject'
import type { RunDeps, RunMemory, RunStorage } from '../runObject'

export interface MemoryStorage extends RunStorage {
  data: Map<string, unknown>
  alarm: number | null
}

export function memoryStorage(): MemoryStorage {
  const storage: MemoryStorage = {
    data: new Map(),
    alarm: null,
    get: <T>(key: string) =>
      Promise.resolve(
        storage.data.has(key)
          ? (structuredClone(storage.data.get(key)) as T)
          : undefined,
      ),
    put: (key, value) => {
      storage.data.set(key, structuredClone(value))
      return Promise.resolve()
    },
    deleteAll: () => {
      storage.data.clear()
      return Promise.resolve()
    },
    setAlarm: (at) => {
      storage.alarm = at
      return Promise.resolve()
    },
    deleteAlarm: () => {
      storage.alarm = null
      return Promise.resolve()
    },
  }
  return storage
}

export interface MemoryObject {
  storage: MemoryStorage
  memory: RunMemory
  fetch: (request: Request) => Promise<Response>
}

/** Objects by name; `work` holds what each kept running after its answer. */
export function memoryObjects(deps: Omit<RunDeps, 'storage' | 'keep'>) {
  const objects = new Map<string, MemoryObject>()
  const work: Promise<unknown>[] = []
  const objectOf = (name: string): MemoryObject => {
    const existing = objects.get(name)
    if (existing) return existing
    const storage = memoryStorage()
    const memory: RunMemory = { live: null }
    const object: MemoryObject = {
      storage,
      memory,
      fetch: (request) =>
        answerRunObject(
          request,
          { ...deps, storage, keep: (promise) => work.push(promise) },
          memory,
        ),
    }
    objects.set(name, object)
    return object
  }
  return { objects, objectOf, work, settled: () => Promise.all(work) }
}

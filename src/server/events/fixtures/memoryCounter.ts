// The guests' counter in memory, for tests: the object's own logic over a Map.
import { answerCountsObject, guestCounterOver } from '../guestCounts'
import type { CountsStorage, GuestCounter } from '../guestCounts'

export function memoryCounter(): {
  counter: GuestCounter
  data: Map<string, unknown>
  writes: () => number
} {
  const data = new Map<string, unknown>()
  let writes = 0
  const storage: CountsStorage = {
    get: <T>(key: string) =>
      Promise.resolve(structuredClone(data.get(key)) as T | undefined),
    put: (key, value) => {
      writes += 1
      data.set(key, structuredClone(value))
      return Promise.resolve()
    },
    delete: (keys) => {
      for (const key of keys) data.delete(key)
      return Promise.resolve(keys.length)
    },
    list: <T>({ prefix }: { prefix: string }) =>
      Promise.resolve(
        new Map(
          [...data].filter(([key]) => key.startsWith(prefix)) as [string, T][],
        ),
      ),
  }
  return {
    counter: guestCounterOver(() => ({
      fetch: (request) => answerCountsObject(request, storage),
    })),
    data,
    writes: () => writes,
  }
}

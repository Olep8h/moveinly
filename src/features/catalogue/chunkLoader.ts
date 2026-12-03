/**
 * A chunk loaded on first use: one request at a time, the value kept once it is there, and a
 * failure (offline) passed on and forgotten, so that the next load asks again.
 */
export function createChunkLoader<T>(load: () => Promise<T>) {
  let loading: Promise<T> | null = null
  let value: T | null = null
  return {
    load(): Promise<T> {
      loading ??= load().then(
        (next) => (value = next),
        (error: unknown) => {
          loading = null
          throw error
        },
      )
      return loading
    },
    /** The value once loaded, else null. */
    loaded: (): T | null => value,
  }
}

/** What a place that waits for a chunk shows. */
export type ChunkView = 'closed' | 'loading' | 'failed' | 'ready'

export function chunkView<T>(input: {
  isWanted: boolean
  value: T | null
  failed: boolean
}): ChunkView {
  if (!input.isWanted) return 'closed'
  if (input.value !== null) return 'ready'
  return input.failed ? 'failed' : 'loading'
}

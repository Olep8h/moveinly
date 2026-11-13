export type SaveStatus =
  /** Everything is stored. */
  | 'saved'
  /** A change is waiting for the user to pause. */
  | 'pending'
  | 'saving'
  /** The last save failed; the value is kept and will be tried again. */
  | 'error'

/**
 * Saves the latest value a little while after changes stop coming.
 * Only one save runs at a time; values that arrive during a save wait for it, and only the last one is stored.
 */
export function createAutosave<T>(options: {
  save: (value: T) => Promise<void>
  delayMs: number
  onStatus?: (status: SaveStatus) => void
}) {
  /** The value not stored yet, in a box so that `undefined` can be a value too. */
  let waiting: { value: T } | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let running: Promise<void> | null = null
  let isDisposed = false

  let lastStatus: SaveStatus = 'saved'
  /** Tells the listener, once per change of status. */
  const report = (status: SaveStatus) => {
    if (isDisposed || status === lastStatus) return
    lastStatus = status
    options.onStatus?.(status)
  }

  const run = (): Promise<void> => {
    if (running) return running
    if (!waiting) return Promise.resolve()
    const attempt = waiting
    waiting = null
    report('saving')
    running = options
      .save(attempt.value)
      .then(
        () => true,
        () => {
          // Keep what failed, unless something newer is already waiting.
          waiting ??= attempt
          return false
        },
      )
      .then((isStored) => {
        running = null
        if (!isStored) return report('error')
        // Something arrived while saving: store that too, without another pause.
        if (waiting) return run()
        report('saved')
      })
    return running
  }

  const cancelTimer = () => {
    if (timer !== null) clearTimeout(timer)
    timer = null
  }

  return {
    /** A new value to store once changes have stopped for `delayMs`. */
    schedule(value: T) {
      if (isDisposed) return
      waiting = { value }
      cancelTimer()
      timer = setTimeout(() => {
        timer = null
        void run()
      }, options.delayMs)
      if (!running) report('pending')
    },

    /** Stores what is waiting right now. Resolves when nothing is left to store (or the save failed). */
    flush(): Promise<void> {
      cancelTimer()
      return run()
    },

    /** Tries again after a failed save. */
    retry(): Promise<void> {
      return this.flush()
    },

    /** Drops what is waiting and stops reporting. A save already running is left to finish. */
    dispose() {
      cancelTimer()
      waiting = null
      isDisposed = true
    },
  }
}

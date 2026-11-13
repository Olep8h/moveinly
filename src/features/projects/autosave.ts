export type SaveStatus =
  /** Everything is stored. */
  | 'saved'
  /** A change is waiting for the user to pause. */
  | 'pending'
  | 'saving'
  /** The last save failed; the value is kept and is tried again, by itself and on request. */
  | 'error'

/** After a failed save the next attempt waits this long, then twice as long each time, up to the maximum. */
const FIRST_RETRY_MS = 2000
const MAX_RETRY_MS = 30_000
/** How many attempts closing makes before it gives up. */
const CLOSE_ATTEMPTS = 5

/**
 * Saves the latest value a little while after changes stop coming.
 * Only one save runs at a time; values that arrive during a save wait for it, and only the last one is stored.
 * A failed save is retried with growing pauses, and the value is never dropped while there is hope.
 */
export function createAutosave<T>(options: {
  save: (value: T) => Promise<void>
  delayMs: number
  onStatus?: (status: SaveStatus) => void
}) {
  /** The value not stored yet, in a box so that `undefined` can be a value too. */
  let waiting: { value: T } | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let running: Promise<boolean> | null = null
  let failures = 0
  let isClosed = false

  let lastStatus: SaveStatus = 'saved'
  /** Tells the listener, once per change of status. */
  const report = (status: SaveStatus) => {
    if (isClosed || status === lastStatus) return
    lastStatus = status
    options.onStatus?.(status)
  }

  const cancelTimer = () => {
    if (timer !== null) clearTimeout(timer)
    timer = null
  }

  const startTimer = (delayMs: number) => {
    cancelTimer()
    timer = setTimeout(() => {
      timer = null
      void run()
    }, delayMs)
  }

  /** Stores what is waiting. Resolves to true when nothing is left to store. */
  const run = (): Promise<boolean> => {
    if (running) return running
    if (!waiting) return Promise.resolve(true)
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
        if (!isStored) {
          failures += 1
          report('error')
          if (!isClosed)
            startTimer(
              Math.min(MAX_RETRY_MS, FIRST_RETRY_MS * 2 ** (failures - 1)),
            )
          return false
        }
        failures = 0
        // Something arrived while saving: store that too, without another pause.
        if (waiting) return run()
        report('saved')
        return true
      })
    return running
  }

  return {
    /** A new value to store once changes have stopped for `delayMs`. */
    schedule(value: T) {
      if (isClosed) return
      waiting = { value }
      startTimer(options.delayMs)
      if (!running && failures === 0) report('pending')
    },

    /** Stores what is waiting right now. Resolves when the attempt is over, whether it worked or not. */
    async flush(): Promise<void> {
      cancelTimer()
      await run()
    },

    /** Tries again right away after a failed save. */
    retry(): Promise<void> {
      return this.flush()
    },

    /**
     * For leaving the editor: takes no more values and stores what is waiting, trying a few times
     * if it has to. Resolves to whether everything was stored.
     */
    async close(): Promise<boolean> {
      cancelTimer()
      isClosed = true
      for (let attempt = 1; ; attempt++) {
        if (await run()) return true
        if (attempt >= CLOSE_ATTEMPTS) return false
        await new Promise((resolve) =>
          setTimeout(
            resolve,
            Math.min(MAX_RETRY_MS, FIRST_RETRY_MS * 2 ** (attempt - 1)),
          ),
        )
      }
    },

    /** Drops what is waiting and stops at once. A save already running is left to finish. */
    dispose() {
      cancelTimer()
      waiting = null
      isClosed = true
    },
  }
}

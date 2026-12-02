/** How many steps back the editor remembers. */
export const HISTORY_LIMIT = 200

interface Step<T> {
  /** What was there before the step. */
  state: T
  /** Names the step: it keeps its id through undo and redo. */
  id: number
}

/**
 * Undo and redo stacks for immutable snapshots.
 * `record` is called with the state as it was before a change. While a group is open
 * (a drag, a held arrow key), only the first change of the group is recorded,
 * so the whole gesture is undone in one step.
 */
export function createHistory<T>(limit: number = HISTORY_LIMIT) {
  const past: Step<T>[] = []
  const future: Step<T>[] = []
  let isGroupOpen = false
  let hasGroupStep = false
  let lastId = 0

  return {
    get canUndo() {
      return past.length > 0
    },
    get canRedo() {
      return future.length > 0
    },
    /** The id of the step `undo` would take back; null when there is none. */
    get lastStep(): number | null {
      return past.at(-1)?.id ?? null
    },

    beginGroup() {
      isGroupOpen = true
      hasGroupStep = false
    },
    endGroup() {
      isGroupOpen = false
      hasGroupStep = false
    },

    /** Remembers the state before a change. A new change makes the redo steps unreachable. */
    record(before: T) {
      if (isGroupOpen && hasGroupStep) return
      hasGroupStep = isGroupOpen
      lastId += 1
      past.push({ state: before, id: lastId })
      if (past.length > limit) past.shift()
      future.length = 0
    },

    /** Steps back: returns the state to restore, or undefined when there is nothing to undo. */
    undo(current: T): T | undefined {
      const step = past.pop()
      if (step === undefined) return undefined
      future.push({ state: current, id: step.id })
      return step.state
    },

    /**
     * Takes back the last step and forgets it (an action that failed half-way): returns the state
     * to restore, or undefined when there is nothing; there is nothing to redo afterwards.
     */
    discard(): T | undefined {
      const step = past.pop()
      if (step === undefined) return undefined
      future.length = 0
      return step.state
    },

    /** Steps forward again: returns the state to restore, or undefined when there is nothing to redo. */
    redo(current: T): T | undefined {
      const step = future.pop()
      if (step === undefined) return undefined
      past.push({ state: current, id: step.id })
      return step.state
    },
  }
}

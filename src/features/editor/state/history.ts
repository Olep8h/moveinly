/** How many steps back the editor remembers. */
export const HISTORY_LIMIT = 200

/**
 * Undo and redo stacks for immutable snapshots.
 * `record` is called with the state as it was before a change. While a group is open
 * (a drag, a held arrow key), only the first change of the group is recorded,
 * so the whole gesture is undone in one step.
 */
export function createHistory<T>(limit: number = HISTORY_LIMIT) {
  const past: T[] = []
  const future: T[] = []
  let isGroupOpen = false
  let hasGroupStep = false

  return {
    get canUndo() {
      return past.length > 0
    },
    get canRedo() {
      return future.length > 0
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
      past.push(before)
      if (past.length > limit) past.shift()
      future.length = 0
    },

    /** Steps back: returns the state to restore, or undefined when there is nothing to undo. */
    undo(current: T): T | undefined {
      const before = past.pop()
      if (before !== undefined) future.push(current)
      return before
    },

    /** Steps forward again: returns the state to restore, or undefined when there is nothing to redo. */
    redo(current: T): T | undefined {
      const after = future.pop()
      if (after !== undefined) past.push(current)
      return after
    },
  }
}

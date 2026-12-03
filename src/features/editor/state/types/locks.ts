import type { Selection } from './tools'

/** Locks: what is locked stays where it is and as it is (see `plan/locks.ts`). */
export interface LocksSlice {
  /** Locks or unlocks one thing. */
  setLocked: (target: Selection, locked: boolean) => void
  /** Locks what is selected when it is not locked, unlocks it when it is. False when nothing is selected. */
  toggleSelectionLock: () => boolean
  /** Locks or unlocks the building itself: every room, wall, column, door and window. */
  setStructureLocked: (locked: boolean) => void
  /** Locks the building when it is not wholly locked, unlocks it when it is. False when nothing is built yet. */
  toggleStructureLock: () => boolean
}

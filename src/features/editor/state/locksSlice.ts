import { isLocked, withLock, withStructureLocked } from '#/domain'
import type { GetState, LocksSlice, SetState } from './types'

/** Locks: what is locked stays where it is and as it is. */
export function createLocksSlice(set: SetState, get: GetState): LocksSlice {
  return {
    setLocked: (target, locked) =>
      set((state) => ({ plan: withLock(state.plan, target, locked) })),

    toggleSelectionLock: () => {
      const { selection, plan } = get()
      if (!selection) return false
      // A door in a locked room is held by the room: its own lock is what this switches.
      const own = { ...selection }
      const isOwnLocked = withLock(plan, own, false) !== plan
      set({ plan: withLock(plan, own, !isOwnLocked), notice: null })
      return true
    },

    setStructureLocked: (locked) =>
      set((state) => ({ plan: withStructureLocked(state.plan, locked) })),
  }
}

/** True when what is selected cannot be changed because it, or the room or wall it is in, is locked. */
export function isSelectionLocked(state: {
  selection: ReturnType<GetState>['selection']
  plan: ReturnType<GetState>['plan']
}): boolean {
  return state.selection !== null && isLocked(state.plan, state.selection)
}

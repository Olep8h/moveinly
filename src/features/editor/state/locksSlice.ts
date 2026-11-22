import { isLocked, withLock, withStructureLocked } from '#/domain'
import { withProductSizes } from './planEdits'
import type { LockTarget, PlanDocument } from '#/domain'
import type { GetState, LocksSlice, SetState } from './types'

/**
 * A plan with one thing locked or unlocked. An item that follows its product did not take a
 * new size while it was locked: unlocked, it does.
 */
function relocked(
  plan: PlanDocument,
  target: LockTarget,
  locked: boolean,
): PlanDocument {
  const next = withLock(plan, target, locked)
  return locked ? next : withProductSizes(next)
}

/** Locks: what is locked stays where it is and as it is. */
export function createLocksSlice(set: SetState, get: GetState): LocksSlice {
  return {
    setLocked: (target, locked) =>
      set((state) => ({ plan: relocked(state.plan, target, locked) })),

    toggleSelectionLock: () => {
      const { selection, plan } = get()
      if (!selection) return false
      // A door in a locked room is held by the room: its own lock is what this switches.
      const own = { ...selection }
      const isOwnLocked = withLock(plan, own, false) !== plan
      set({ plan: relocked(plan, own, !isOwnLocked), notice: null })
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

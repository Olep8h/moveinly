import { isLocked, withLock } from '#/domain'
import { useEditor } from '../state/EditorStoreProvider'

/**
 * The lock of what is selected: whether it can be changed, whether the lock is its own (a door
 * can also be held by the room it is in), and the switch.
 */
export function useSelectionLock() {
  const isHeld = useEditor(
    (state) =>
      state.selection !== null && isLocked(state.plan, state.selection),
  )
  const isOwn = useEditor((state) => {
    const { selection, plan } = state
    if (!selection) return false
    const lists = {
      room: plan.rooms,
      wall: plan.walls,
      structure: plan.structures,
      opening: plan.openings,
      item: plan.items,
    }
    return lists[selection.kind].some(
      (entry) => entry.id === selection.id && entry.locked === true,
    )
  })
  // Held without its own lock: the wall it is in is held (a door or window only).
  const isInHeldWall = useEditor((state) => {
    const { selection, plan } = state
    if (selection?.kind !== 'opening') return false
    return isLocked(withLock(plan, selection, false), selection)
  })
  const toggle = useEditor((state) => state.toggleSelectionLock)
  return {
    /** It cannot be moved, resized or deleted. */
    isLocked: isHeld,
    /** The lock is on the thing itself: switching it unlocks. */
    isOwnLocked: isOwn,
    /** Locked only because the room or wall it is in is locked. */
    isHeldByHost: isHeld && !isOwn,
    /** A door or window whose wall is held, whatever its own lock: no copy can go into that wall. */
    isInHeldWall,
    toggle,
  }
}

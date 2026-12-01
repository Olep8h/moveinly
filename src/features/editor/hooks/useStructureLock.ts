import { isStructureLocked } from '#/domain'
import { useEditor } from '../state/EditorStoreProvider'

/** The one lock of the building (every room, wall, column, door and window): its state and its switch (Shift+L). */
export function useStructureLock() {
  const hasStructure = useEditor(
    (state) =>
      state.plan.rooms.length +
        state.plan.walls.length +
        state.plan.structures.length >
      0,
  )
  const isLocked = useEditor((state) => isStructureLocked(state.plan))
  const toggle = useEditor((state) => state.toggleStructureLock)
  return { hasStructure, isLocked, toggle }
}

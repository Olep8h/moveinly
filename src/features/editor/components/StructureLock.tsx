import { Lock, LockOpen } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { isStructureLocked } from '#/domain'
import { m } from '#/paraglide/messages'
import { useEditor } from '../state/EditorStoreProvider'

/**
 * One switch for the whole building: "the walls are final, now the furniture". Locks every
 * room, wall, column, door and window, or unlocks them. Nothing while there is nothing to lock.
 */
export function StructureLock() {
  const hasStructure = useEditor(
    (state) =>
      state.plan.rooms.length +
        state.plan.walls.length +
        state.plan.structures.length >
      0,
  )
  const isHeld = useEditor((state) => isStructureLocked(state.plan))
  const setStructureLocked = useEditor((state) => state.setStructureLocked)
  if (!hasStructure) return null
  return (
    <div className="bg-card shrink-0 rounded-xl border p-2 shadow-sm">
      <Button
        variant="ghost"
        size="sm"
        className="h-auto w-full justify-start py-1.5 text-left text-xs whitespace-normal"
        data-testid="structure-lock"
        aria-pressed={isHeld}
        onClick={() => setStructureLocked(!isHeld)}
      >
        {isHeld ? <LockOpen /> : <Lock />}
        {isHeld ? m.editor_unlock_structure() : m.editor_lock_structure()}
      </Button>
    </div>
  )
}

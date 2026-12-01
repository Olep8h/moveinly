import { Lock, LockOpen } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { useStructureLock } from '../hooks/useStructureLock'

/**
 * One switch for the whole building: "the walls are final, now the furniture". Locks every
 * room, wall, column, door and window, or unlocks them (also Shift+L and the context menu).
 * Nothing while there is nothing to lock.
 */
export function StructureLock() {
  const lock = useStructureLock()
  if (!lock.hasStructure) return null
  const label = lock.isLocked
    ? m.editor_unlock_structure()
    : m.editor_lock_structure()
  return (
    <div className="bg-card shrink-0 rounded-xl border p-2 shadow-sm">
      <Button
        variant="ghost"
        size="sm"
        className="h-auto w-full justify-start py-1.5 text-left text-xs whitespace-normal"
        data-testid="structure-lock"
        aria-keyshortcuts="Shift+L"
        title={`${label} (Shift+L)`}
        onClick={() => lock.toggle()}
      >
        {lock.isLocked ? <LockOpen /> : <Lock />}
        {label}
      </Button>
    </div>
  )
}

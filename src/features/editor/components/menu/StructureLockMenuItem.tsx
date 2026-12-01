import { Lock, LockOpen } from 'lucide-react'
import {
  ContextMenuItem,
  ContextMenuShortcut,
} from '#/components/ui/context-menu'
import { m } from '#/paraglide/messages'
import { useStructureLock } from '../../hooks/useStructureLock'

/** The building's lock in the context menu of a room, wall, column, door or window. */
export function StructureLockMenuItem() {
  const lock = useStructureLock()
  if (!lock.hasStructure) return null
  return (
    <ContextMenuItem onSelect={() => lock.toggle()}>
      {lock.isLocked ? <LockOpen /> : <Lock />}
      {lock.isLocked ? m.editor_unlock_structure() : m.editor_lock_structure()}
      <ContextMenuShortcut>Shift+L</ContextMenuShortcut>
    </ContextMenuItem>
  )
}

import { Lock, LockOpen, Trash2 } from 'lucide-react'
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuShortcut,
} from '#/components/ui/context-menu'
import { m } from '#/paraglide/messages'
import { focusEditorCanvas } from '../canvas/focus'
import { useSelectionLock } from '../hooks/useSelectionLock'
import { useEditor } from '../state/EditorStoreProvider'
import { ItemMenuItems } from './menu/ItemMenuItems'
import { OpeningMenuItems } from './menu/OpeningMenuItems'
import { RoomMenuItems } from './menu/RoomMenuItems'
import { StructureLockMenuItem } from './menu/StructureLockMenuItem'
import { StructureMenuItems } from './menu/StructureMenuItems'
import { WallMenuItems } from './menu/WallMenuItems'
import { DELETE_LABEL, deletableKind } from './selectionKind'
import { currentPlatform, shownKey } from './selection/panelActions'

/**
 * What the context menu of the canvas offers for the selection: the same actions as the
 * properties panel and the shortcuts, one right click (or Shift+F10) away.
 */
export function SelectionMenu() {
  const selection = useEditor((state) => state.selection)
  const kind = useEditor(deletableKind)
  const deleteSelection = useEditor((state) => state.deleteSelection)
  const lock = useSelectionLock()

  if (!selection || !kind) return null
  const { id } = selection

  return (
    <ContextMenuContent
      aria-label={m.editor_menu_label()}
      // Kept inside the window on a narrow screen (finding 12 of the mobile audit): a gap from the
      // edges, no wider than the window, and scrolling when taller than the room left.
      collisionPadding={8}
      className="max-h-(--radix-context-menu-content-available-height) max-w-[calc(100vw-1rem)] overflow-y-auto"
      // When the menu closes, the focus goes back to the plan a moment later. If the menu has been
      // opened again by then (a quick second right click), that late focus would land outside the
      // new menu and close it at once: give the focus back only when no menu is open.
      onCloseAutoFocus={(event) => {
        event.preventDefault()
        if (!document.querySelector('[data-slot="context-menu-content"]'))
          focusEditorCanvas()
      }}
    >
      {kind === 'item' && <ItemMenuItems id={id} />}
      {kind === 'structure' && <StructureMenuItems id={id} />}
      {kind === 'room' && <RoomMenuItems id={id} />}
      {kind === 'wall' && <WallMenuItems id={id} />}
      {(kind === 'door' || kind === 'window' || kind === 'passage') && (
        <OpeningMenuItems id={id} kind={kind} />
      )}
      <ContextMenuItem onSelect={() => lock.toggle()}>
        {lock.isOwnLocked ? <LockOpen /> : <Lock />}
        {lock.isOwnLocked ? m.editor_unlock() : m.editor_lock()}
        <ContextMenuShortcut>L</ContextMenuShortcut>
      </ContextMenuItem>
      {kind !== 'item' && <StructureLockMenuItem />}
      <ContextMenuItem
        variant="destructive"
        disabled={lock.isLocked}
        onSelect={deleteSelection}
      >
        <Trash2 />
        {DELETE_LABEL[kind]()}
        <ContextMenuShortcut>
          {shownKey('delete', currentPlatform())}
        </ContextMenuShortcut>
      </ContextMenuItem>
    </ContextMenuContent>
  )
}

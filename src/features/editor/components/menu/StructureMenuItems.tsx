import { Copy, RotateCw } from 'lucide-react'
import {
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
} from '#/components/ui/context-menu'
import { m } from '#/paraglide/messages'
import { useEditor, useEditorStore } from '../../state/EditorStoreProvider'

/** What the context menu offers for a column. */
export function StructureMenuItems({ id }: { id: string }) {
  const duplicateStructure = useEditor((state) => state.duplicateStructure)
  const store = useEditorStore()
  /** A quarter turn clockwise. */
  const turn = () => {
    const state = store.getState()
    const column = state.plan.structures.find((entry) => entry.id === id)
    if (column) state.setStructureRotation(id, column.rotation + 90)
  }
  return (
    <>
      <ContextMenuItem onSelect={() => duplicateStructure(id)}>
        <Copy />
        {m.editor_item_duplicate()}
        <ContextMenuShortcut>Ctrl+D</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem onSelect={turn}>
        <RotateCw />
        {m.editor_item_rotate_90()}
        <ContextMenuShortcut>Shift+E</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuSeparator />
    </>
  )
}

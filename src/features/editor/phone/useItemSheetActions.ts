import { isLocked } from '#/domain'
import { m } from '#/paraglide/messages'
import { useEditor, useEditorStore } from '../state/EditorStoreProvider'
import { focusPhoneUndo } from './PhoneBottomBar'
import type { Item } from '#/domain'

/**
 * The item sheet's actions: Rotate 90°, Move, Duplicate, Delete. The store's own rules hold (a
 * locked piece is not turned, moved or deleted: those stay in reach and do nothing, as on the
 * desktop panel). After Delete the sheet goes with the selection: the focus goes to Undo.
 */
export function useItemSheetActions(item: Item, onMove: () => void) {
  const store = useEditorStore()
  const isHeld = useEditor((state) =>
    isLocked(state.plan, { kind: 'item', id: item.id }),
  )
  const unlessHeld = (run: () => void) => () => {
    if (!isHeld) run()
  }
  return {
    isLocked: isHeld,
    list: [
      {
        id: 'rotate' as const,
        label: m.editor_item_rotate_90(),
        isDisabled: isHeld,
        run: unlessHeld(() => store.getState().rotateItem(item.id, 90)),
      },
      {
        id: 'move' as const,
        label: m.editor_phone_move(),
        isDisabled: isHeld,
        run: unlessHeld(onMove),
      },
      {
        id: 'duplicate' as const,
        label: m.editor_item_duplicate(),
        isDisabled: false,
        run: () => void store.getState().duplicateItem(item.id),
      },
      {
        id: 'delete' as const,
        label: m.editor_delete(),
        isDisabled: isHeld,
        run: unlessHeld(() => {
          store.getState().deleteItem(item.id)
          requestAnimationFrame(focusPhoneUndo)
        }),
      },
    ],
  }
}

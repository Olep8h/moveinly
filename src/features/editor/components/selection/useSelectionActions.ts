import { m } from '#/paraglide/messages'
import { focusEditorCanvas } from '../../canvas/focus'
import { useSelectionLock } from '../../hooks/useSelectionLock'
import { useEditor, useEditorStore } from '../../state/EditorStoreProvider'
import { deletableKind } from '../selectionKind'
import { ACTION_KEYS, PANEL_ACTIONS } from './panelActions'
import type { SelectionAction } from './panelActions'

export interface PanelAction {
  id: SelectionAction
  label: string
  /** The key, as the tooltip writes it and as `aria-keyshortcuts` names it. */
  keys: { shown: string; aria: string }
  /** It would do nothing now (a locked thing is not deleted); the button stays focusable. */
  isDisabled: boolean
  /** The lock's button while the thing is locked: it unlocks. */
  isUnlock: boolean
  run: () => void
}

/**
 * The actions in the title line of the selection's card: the same as their keys and the
 * context menu.
 */
export function useSelectionActions(): ReadonlyArray<PanelAction> {
  const store = useEditorStore()
  const kind = useEditor(deletableKind)
  const lock = useSelectionLock()
  if (kind === null) return []

  const runners: Record<SelectionAction, () => void> = {
    duplicate: () => {
      const state = store.getState()
      const { selection } = state
      if (selection?.kind === 'item') state.duplicateItem(selection.id)
      else if (selection?.kind === 'structure')
        state.duplicateStructure(selection.id)
      else if (selection?.kind === 'opening')
        state.duplicateOpening(selection.id)
    },
    rotate: () => {
      const state = store.getState()
      const { selection } = state
      if (selection?.kind === 'item') state.rotateItem(selection.id, 90)
      else if (selection?.kind === 'structure') {
        const column = state.plan.structures.find(
          (entry) => entry.id === selection.id,
        )
        if (column) state.setStructureRotation(column.id, column.rotation + 90)
      }
    },
    lock: () => lock.toggle(),
    delete: () => {
      store.getState().deleteSelection()
      // The card goes with the selection (unless it is locked: then nothing goes).
      if (!lock.isLocked) focusEditorCanvas()
    },
  }
  const labels: Record<SelectionAction, string> = {
    duplicate: m.editor_item_duplicate(),
    rotate: m.editor_item_rotate_90(),
    lock: lock.isOwnLocked ? m.editor_unlock() : m.editor_lock(),
    delete: m.editor_delete(),
  }
  return PANEL_ACTIONS[kind].map((id) => ({
    id,
    label: labels[id],
    keys: ACTION_KEYS[id],
    // Locked: it cannot be copied (a copy is not locked, so that is allowed), turned or deleted.
    isDisabled: lock.isLocked && (id === 'rotate' || id === 'delete'),
    isUnlock: id === 'lock' && lock.isOwnLocked,
    run: runners[id],
  }))
}

// The editor's keyboard shortcuts: which key does what to the editor's state.
// No listeners here: `useEditorShortcuts` hands the key presses over.
import { ITEM_ROTATION_STEP_DEG } from '../state/constants'
import { isActivatedBySpace, isTyping } from './eventTargets'
import type { EditorState, Tool } from '../state/types'

type Key = Pick<
  KeyboardEvent,
  'key' | 'shiftKey' | 'ctrlKey' | 'metaKey' | 'altKey' | 'target'
>

const TOOL_KEYS: Readonly<Record<string, Tool>> = {
  v: 'select',
  r: 'rect',
  p: 'polygon',
  w: 'wall',
  c: 'column',
  d: 'door',
  o: 'window',
}

/** Ctrl or Cmd with a letter: copy the selection, undo, redo. True when the key was one of these. */
function runCommand(event: Key, state: EditorState): boolean {
  const key = event.key.toLowerCase()
  if (
    key === 'd' &&
    event.target instanceof HTMLElement &&
    event.target.closest('[role="menu"]')
  )
    // With the context menu open, Ctrl+D must still not open the bookmark dialog.
    return true
  // In a text field these keys undo typing, as everywhere.
  if (isTyping(event.target)) return false
  if (key === 'd') {
    // Also when nothing can be duplicated: the browser's bookmark dialog must not open over the plan.
    if (state.selection?.kind === 'item')
      state.duplicateItem(state.selection.id)
    else if (state.selection?.kind === 'structure')
      state.duplicateStructure(state.selection.id)
    else if (state.selection?.kind === 'opening')
      state.duplicateOpening(state.selection.id)
  } else if (key === 'z' && event.shiftKey) state.redo()
  else if (key === 'z') state.undo()
  else if (key === 'y' && !event.shiftKey) state.redo()
  else return false
  return true
}

/** A key on its own. True when it was a shortcut. */
function runKey(event: Key, state: EditorState): boolean {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
  if (Object.hasOwn(TOOL_KEYS, key)) {
    state.setTool(TOOL_KEYS[key])
    return true
  }
  const { selection } = state
  switch (key) {
    case 'n':
      // Walks the selection through everything on the plan: the way to reach a wall,
      // door or window without the pointer.
      state.selectNext(event.shiftKey ? -1 : 1)
      return true
    case 'b': {
      // B opens the product of the selected item (or the form for a new one); Shift+B the shopping list.
      if (event.shiftKey) {
        state.setShoppingListOpen(true)
        return true
      }
      if (selection?.kind !== 'item') return false
      const productId = state.plan.items.find(
        (item) => item.id === selection.id,
      )?.productId
      state.openProductEditor(
        productId === undefined ? { itemId: selection.id } : { productId },
      )
      return true
    }
    case 'k':
      // K finds something real for the selected item in the catalogue.
      if (selection?.kind !== 'item') return false
      state.openCatalogueFinder(selection.id)
      return true
    case 'x':
    case 'y':
      // X puts the selected item in the middle between the walls on its left and right, Y between those above and below it.
      if (selection?.kind !== 'item') return false
      state.alignItem(selection.id, { kind: 'centre', axis: key })
      return true
    case 'l':
      // L locks what is selected, or unlocks it; Shift+L the rooms, walls, doors and windows.
      return event.shiftKey
        ? state.toggleStructureLock()
        : state.toggleSelectionLock()
    case 'h':
    case 'f':
      // H moves the hinges of the selected door to its other side, F makes it open the other way.
      if (selection?.kind !== 'opening') return false
      state.flipDoor(selection.id, key === 'h' ? 'hinge' : 'swing')
      return true
    case 'q':
    case 'e': {
      // Q and E turn the selected item: 15 degrees, a quarter turn with Shift.
      const direction = key === 'q' ? -1 : 1
      const turn = direction * (event.shiftKey ? 90 : ITEM_ROTATION_STEP_DEG)
      if (selection?.kind === 'item') state.rotateItem(selection.id, turn)
      else if (selection?.kind === 'structure') {
        const column = state.plan.structures.find(
          (entry) => entry.id === selection.id,
        )
        if (column)
          state.setStructureRotation(column.id, column.rotation + turn)
      } else return false
      return true
    }
    case ' ':
      // Space + drag pans. On a button Space keeps its usual meaning.
      if (isActivatedBySpace(event.target)) return false
      state.setPanKeyHeld(true)
      return true
    case 'Escape':
      // Step back once: drop the draft, then leave the tool, then clear the selection.
      if (
        state.draftRect ||
        state.draftPolygon ||
        state.draftWall ||
        state.calibration?.a
      )
        state.clearDraft()
      else if (state.tool !== 'select') state.setTool('select')
      else state.select(null)
      return true
    case 'Delete':
    case 'Backspace':
      if (state.draftPolygon) {
        // While drawing by points, step back one corner.
        state.removeLastDraftPolygonPoint()
        return true
      }
      if (!selection) return false
      state.deleteSelection()
      return true
    default:
      return false
  }
}

/**
 * Acts on a key press anywhere on the editor's page. Returns true when the key was a shortcut:
 * the browser must then not act on it as well.
 */
export function runShortcut(event: Key, state: EditorState): boolean {
  if ((event.ctrlKey || event.metaKey) && !event.altKey)
    return runCommand(event, state)
  if (event.ctrlKey || event.metaKey || event.altKey) return false
  if (isTyping(event.target)) return false
  return runKey(event, state)
}

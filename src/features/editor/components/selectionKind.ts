import { m } from '#/paraglide/messages'
import type { EditorState } from '../state/editorStore'

/** The label of the Delete action for each kind of thing that can be selected. */
export const DELETE_LABEL = {
  room: m.editor_delete_room,
  wall: m.editor_delete_wall,
  structure: m.editor_delete_structure,
  item: m.editor_delete_item,
  door: m.editor_delete_opening_door,
  window: m.editor_delete_opening_window,
  passage: m.editor_delete_opening_passage,
}

/** What is selected, with doors and windows told apart; null when nothing is selected. */
export function deletableKind(
  state: EditorState,
): keyof typeof DELETE_LABEL | null {
  const { selection } = state
  if (!selection) return null
  if (selection.kind !== 'opening') return selection.kind
  return (
    state.plan.openings.find((opening) => opening.id === selection.id)?.type ??
    null
  )
}

import { useEditor } from '../../state/EditorStoreProvider'
import type { Item, Opening, Room, Structure, Wall } from '#/domain'

/** The one thing that is selected, with what kind of thing it is. */
export type SelectedThing =
  | { kind: 'room'; room: Room }
  | { kind: 'wall'; wall: Wall }
  | { kind: 'structure'; structure: Structure }
  | { kind: 'opening'; opening: Opening }
  | { kind: 'item'; item: Item }

/** What is selected on the plan, as the thing itself; null when nothing is, or it is gone. */
export function useSelectedThing(): SelectedThing | null {
  const selection = useEditor((state) => state.selection)
  const room = useEditor(
    (state) =>
      state.plan.rooms.find((entry) => entry.id === state.selectedRoomId) ??
      null,
  )
  // Each is looked up on its own, so that the panel is drawn again only when its own thing changes.
  const wall = useEditor((state) =>
    selection?.kind === 'wall'
      ? (state.plan.walls.find((entry) => entry.id === selection.id) ?? null)
      : null,
  )
  const structure = useEditor((state) =>
    selection?.kind === 'structure'
      ? (state.plan.structures.find((entry) => entry.id === selection.id) ??
        null)
      : null,
  )
  const opening = useEditor((state) =>
    selection?.kind === 'opening'
      ? (state.plan.openings.find((entry) => entry.id === selection.id) ?? null)
      : null,
  )
  const item = useEditor((state) =>
    selection?.kind === 'item'
      ? (state.plan.items.find((entry) => entry.id === selection.id) ?? null)
      : null,
  )
  if (room) return { kind: 'room', room }
  if (wall) return { kind: 'wall', wall }
  if (structure) return { kind: 'structure', structure }
  if (opening) return { kind: 'opening', opening }
  if (item) return { kind: 'item', item }
  return null
}

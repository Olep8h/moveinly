import { m } from '#/paraglide/messages'
import { useEditor } from '../state/EditorStoreProvider'

/**
 * Dividing a room along a free wall: whether this wall can do it, the action itself, and the
 * check to run after the wall was reshaped (a wall that now reaches from wall to wall divides
 * the room by itself, as it does when it is drawn).
 */
export function useWallDivide(wallId: string) {
  const state = useEditor((editor) => editor.divideStateOf(wallId))
  const splitRoomAtWall = useEditor((editor) => editor.splitRoomAtWall)
  const divideIfAcross = useEditor((editor) => editor.divideIfAcross)
  const newRoomName = useEditor((editor) =>
    m.editor_room_default_name({ number: editor.roomsCreated + 1 }),
  )
  return {
    state,
    /** What the action is called: a wall that stops short is first carried to the room's walls. */
    label:
      state === 'extend'
        ? m.editor_wall_extend_split()
        : m.editor_wall_split_room(),
    /** Why the room cannot be divided along this wall; null when it can, or the wall is in no room. */
    reason: state === 'blocked' ? m.editor_wall_split_blocked() : null,
    canDivide: state === 'ready' || state === 'extend',
    divide: () => splitRoomAtWall(wallId, newRoomName),
    divideIfAcross: () => divideIfAcross(wallId, newRoomName),
  }
}

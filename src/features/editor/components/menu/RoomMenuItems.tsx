import { Merge, Sofa } from 'lucide-react'
import {
  ContextMenuItem,
  ContextMenuSeparator,
} from '#/components/ui/context-menu'
import { mergeableNeighbours } from '#/domain'
import { m } from '#/paraglide/messages'
import { useEditor } from '../../state/EditorStoreProvider'
import { roomLabel } from '../selection/roomLabel'

/**
 * What the context menu offers for a room: furnishing it within a budget, and joining it with a
 * neighbour it shares a wall with.
 */
export function RoomMenuItems({ id }: { id: string }) {
  const plan = useEditor((state) => state.plan)
  const mergeRooms = useEditor((state) => state.mergeRooms)
  const openRoomBudget = useEditor((state) => state.openRoomBudget)
  const neighbours = mergeableNeighbours(plan, id)
  return (
    <>
      <ContextMenuItem onSelect={() => openRoomBudget(id)}>
        <Sofa />
        {m.editor_room_budget_furnish()}
      </ContextMenuItem>
      <ContextMenuSeparator />
      {neighbours.map((neighbour) => (
        <ContextMenuItem
          key={neighbour.roomId}
          onSelect={() => mergeRooms(id, neighbour.pointId, neighbour.roomId)}
        >
          <Merge />
          {m.editor_room_merge({
            name: roomLabel(
              plan.rooms.find((entry) => entry.id === neighbour.roomId),
            ),
          })}
        </ContextMenuItem>
      ))}
      {neighbours.length > 0 && <ContextMenuSeparator />}
    </>
  )
}

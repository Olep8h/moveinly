import { Merge } from 'lucide-react'
import {
  ContextMenuItem,
  ContextMenuSeparator,
} from '#/components/ui/context-menu'
import { mergeableNeighbours } from '#/domain'
import { m } from '#/paraglide/messages'
import { useEditor } from '../../state/EditorStoreProvider'
import { roomLabel } from '../selection/roomLabel'

/** What the context menu offers for a room: joining it with a neighbour it shares a wall with. */
export function RoomMenuItems({ id }: { id: string }) {
  const plan = useEditor((state) => state.plan)
  const mergeRooms = useEditor((state) => state.mergeRooms)
  const neighbours = mergeableNeighbours(plan, id)
  if (neighbours.length === 0) return null
  return (
    <>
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
      <ContextMenuSeparator />
    </>
  )
}

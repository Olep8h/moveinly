import { Merge } from 'lucide-react'
import { mergeableNeighbours } from '#/domain'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { useEditor } from '../../state/EditorStoreProvider'
import type { Room } from '#/domain'
import { roomLabel } from './roomLabel'
import { useEdgeHighlight } from './useEdgeHighlight'

/** Joining the room with a neighbour: the wall the two share is taken away. */
export function RoomNeighbours({ room }: { room: Room }) {
  const plan = useEditor((state) => state.plan)
  const mergeRooms = useEditor((state) => state.mergeRooms)
  const highlight = useEdgeHighlight()
  const neighbours = mergeableNeighbours(plan, room.id)
  if (neighbours.length === 0) return null
  return (
    <div className="flex flex-col gap-1">
      {neighbours.map((neighbour) => {
        const other = plan.rooms.find((entry) => entry.id === neighbour.roomId)
        const edge = { roomId: room.id, pointId: neighbour.pointId }
        return (
          <Button
            key={neighbour.roomId}
            variant="ghost"
            size="sm"
            className="h-auto justify-start py-1.5 text-left whitespace-normal"
            {...highlight.markerOf(edge)}
            onClick={() => {
              highlight.clear()
              mergeRooms(room.id, neighbour.pointId, neighbour.roomId)
            }}
          >
            <Merge />
            {m.editor_room_merge({ name: roomLabel(other) })}
          </Button>
        )
      })}
    </div>
  )
}

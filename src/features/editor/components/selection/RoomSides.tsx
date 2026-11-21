import { formatLength } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { useEditor } from '../../state/EditorStoreProvider'
import type { Room } from '#/domain'
import { Choice } from './Choice'
import { useEdgeHighlight } from './useEdgeHighlight'

/**
 * What stands on each side of a balcony, loggia or terrace. Pointing at a row, or moving
 * the focus into it, marks that side on the plan.
 */
export function RoomSides({ room }: { room: Room }) {
  const setEdgeBoundary = useEditor((state) => state.setEdgeBoundary)
  const highlight = useEdgeHighlight()
  const locale = getLocale()
  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-medium">{m.editor_room_sides()}</span>
      {room.points.map((point, index) => {
        const next = room.points[(index + 1) % room.points.length]
        const length = formatLength(
          Math.hypot(next.x - point.x, next.y - point.y),
          { unit: 'cm', locale, withUnit: true },
        )
        const edge = { roomId: room.id, pointId: point.id }
        return (
          <div key={point.id} {...highlight.markerOf(edge)}>
            <Choice
              label={m.editor_room_side({ number: index + 1, length })}
              value={point.boundary ?? 'wall'}
              options={[
                ['wall', m.editor_boundary_wall()],
                ['railing', m.editor_boundary_railing()],
                ['none', m.editor_boundary_none()],
              ]}
              onChange={(boundary) =>
                setEdgeBoundary(room.id, point.id, boundary)
              }
            />
          </div>
        )
      })}
    </div>
  )
}

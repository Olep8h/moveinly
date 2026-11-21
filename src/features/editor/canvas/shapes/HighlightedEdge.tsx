import { Line } from 'react-konva'
import { canvasTheme } from '../../theme'
import type { PlanDocument, Viewport } from '#/domain'
import { toFlatPx } from './metrics'

/** Marks one side of a room, so the user can tell which side a row of the panel is about. */
export function HighlightedEdge(props: {
  plan: PlanDocument
  edge: { roomId: string; pointId: string }
  viewport: Viewport
}) {
  const room = props.plan.rooms.find((entry) => entry.id === props.edge.roomId)
  const index =
    room?.points.findIndex((point) => point.id === props.edge.pointId) ?? -1
  if (!room || index === -1) return null
  const ends = [
    room.points[index],
    room.points[(index + 1) % room.points.length],
  ]
  return (
    <Line
      points={toFlatPx(ends, props.viewport)}
      stroke={canvasTheme.accent}
      strokeWidth={5}
      lineCap="round"
    />
  )
}

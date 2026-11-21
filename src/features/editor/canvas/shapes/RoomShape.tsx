import { Group, Line, Shape } from 'react-konva'
import { isOutdoorKind, mmToPx, roomWalls } from '#/domain'
import { canvasTheme } from '../../theme'
import type { PlanDocument, Point, Room, Viewport } from '#/domain'
import { toFlatPx, roomFillColor } from './metrics'

/** The walls and the floor of a room. Its labels are drawn later, over the furniture (see RoomLabels). */
export function RoomShape(props: {
  room: Room
  plan: PlanDocument
  viewport: Viewport
  isSelected: boolean
  isTranslucent: boolean
}) {
  const { room, plan, viewport, isSelected } = props
  const walls = roomWalls(room, plan.wallThickness)

  return (
    <Group>
      {/* Walls: one polygon per edge, plus a filler at each corner (a bevel or a thickness step
          leaves a gap between neighbours). The room itself is not painted here, so a see-through
          room fill shows the plan image rather than the wall colour. */}
      <Shape
        sceneFunc={(context) => {
          const fillPolygon = (points: ReadonlyArray<Point>) => {
            context.beginPath()
            points.forEach((point, index) => {
              const px = mmToPx(point, viewport)
              if (index === 0) context.moveTo(px.x, px.y)
              else context.lineTo(px.x, px.y)
            })
            context.closePath()
            context.fill()
            // A hairline in the same colour hides the seams between neighbouring polygons.
            context.stroke()
          }
          context.setAttr('fillStyle', canvasTheme.wall)
          context.setAttr('strokeStyle', canvasTheme.wall)
          context.setAttr('lineWidth', 0.5)
          walls.forEach((wall, index) => {
            const previous = walls[(index + walls.length - 1) % walls.length]
            // A railing is a lighter thing than a wall.
            const color =
              wall.boundary === 'railing'
                ? canvasTheme.railing
                : canvasTheme.wall
            context.setAttr('fillStyle', color)
            context.setAttr('strokeStyle', color)
            // An open edge has nothing on it, and its corners belong to the neighbouring walls.
            if (wall.thickness === 0) return
            fillPolygon(wall.polygon)
            fillPolygon([wall.polygon[0], previous.polygon[2], wall.polygon[3]])
          })
        }}
      />
      <Line
        points={toFlatPx(room.points, viewport)}
        closed
        fill={roomFillColor(
          isSelected,
          props.isTranslucent,
          isOutdoorKind(room.kind),
        )}
        stroke={isSelected ? canvasTheme.accent : undefined}
        strokeWidth={2}
      />
    </Group>
  )
}

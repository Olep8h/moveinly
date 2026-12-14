import { partOfWall, wallShare } from '../plan/drawing'
import { COLORS } from '../theme'
import { closedPath } from './svg'
import type { PlanDrawing } from '../plan/drawing'

/** Each room's walls, drawn around it as far as `walls` says (plan millimetres). */
export function PlanWalls(props: { drawing: PlanDrawing; walls: number[] }) {
  return props.drawing.rooms.flatMap((room, roomIndex) => {
    const share = props.walls[roomIndex] ?? 0
    if (share <= 0) return []
    return room.walls.map((wall, index) => {
      const part = wallShare(index, room.walls.length, share)
      if (part <= 0) return null
      return (
        <path
          key={`${room.id}-${index}`}
          d={closedPath(partOfWall(wall.polygon, part))}
          fill={wall.isRailing ? COLORS.railing : COLORS.wall}
        />
      )
    })
  })
}

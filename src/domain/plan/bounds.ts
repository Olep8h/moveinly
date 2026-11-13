import { wallPolygon } from '../geometry/freeWall'
import { footprintOutline } from '../geometry/items'
import { boundingBox } from '../geometry/polygon'
import { roomWalls } from '../geometry/walls'
import type { BoundingBox } from '../geometry/polygon'
import type { PlanDocument } from './schema'

/**
 * The box around everything drawn on the plan: rooms with their walls, free walls, columns
 * and furniture. The plan image is not counted (its size is not in the document).
 * Null when nothing is drawn.
 */
export function planBounds(plan: PlanDocument): BoundingBox | null {
  return boundingBox([
    ...plan.rooms.flatMap((room) => [
      ...room.points,
      ...roomWalls(room, plan.wallThickness).flatMap((wall) => wall.polygon),
    ]),
    ...plan.walls.flatMap(wallPolygon),
    ...plan.structures.flatMap(footprintOutline),
    ...plan.items.flatMap(footprintOutline),
  ])
}

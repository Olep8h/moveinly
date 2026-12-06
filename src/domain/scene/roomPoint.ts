import {
  boundingBox,
  polygonContainsPoint,
  polygonEdges,
} from '../geometry/polygon'
import { distanceToSegment } from '../geometry/segment'
import type { Point } from '../geometry/vec'
import type { Room } from '../plan/schema'

const GRID = 100

/** The point of a room farthest from its walls, on a 100 mm grid; null for a room with no area. */
export function innerPoint(room: Room): Point | null {
  const box = boundingBox(room.points)
  if (!box) return null
  const edges = polygonEdges(room.points)
  let best: Point | null = null
  let bestDistance = -1
  for (let x = box.minX + GRID / 2; x < box.maxX; x += GRID)
    for (let y = box.minY + GRID / 2; y < box.maxY; y += GRID) {
      const point = { x, y }
      if (!polygonContainsPoint(room.points, point)) continue
      const gap = Math.min(
        ...edges.map((edge) => distanceToSegment(point, edge)),
      )
      if (gap > bestDistance) {
        bestDistance = gap
        best = point
      }
    }
  return best
}

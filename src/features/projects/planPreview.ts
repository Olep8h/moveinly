import { boundingBox, footprintOutline, roomWalls, wallPolygon } from '#/domain'
import type { PlanDocument, Point } from '#/domain'

/** What a small picture of a plan is drawn from, in plan millimetres. */
export interface PlanPreview {
  viewBox: { x: number; y: number; width: number; height: number }
  rooms: Array<{ floor: Point[]; walls: Point[][] }>
  /** Free walls and columns. */
  walls: Point[][]
  items: Array<{ outline: Point[]; color: string }>
}

/**
 * The shapes of a plan and the box that frames them, for a thumbnail.
 * `margin` is the empty space around the plan, as a share of its larger side.
 * Null when nothing is drawn yet.
 */
export function planPreview(
  plan: PlanDocument,
  margin = 0.08,
): PlanPreview | null {
  const rooms = plan.rooms.map((room) => ({
    floor: room.points.map(({ x, y }) => ({ x, y })),
    walls: roomWalls(room, plan.wallThickness)
      .filter((wall) => wall.thickness > 0)
      .map((wall) => wall.polygon),
  }))
  const walls = [
    ...plan.walls.map(wallPolygon),
    ...plan.structures.map(footprintOutline),
  ]
  const items = plan.items.map((item) => ({
    outline: footprintOutline(item),
    color: item.color,
  }))

  const box = boundingBox([
    ...rooms.flatMap((room) => [...room.floor, ...room.walls.flat()]),
    ...walls.flat(),
    ...items.flatMap((item) => item.outline),
  ])
  if (!box) return null

  const pad = Math.max(box.maxX - box.minX, box.maxY - box.minY) * margin
  return {
    viewBox: {
      x: Math.round(box.minX - pad) + 0,
      y: Math.round(box.minY - pad) + 0,
      width: Math.round(box.maxX - box.minX + 2 * pad),
      height: Math.round(box.maxY - box.minY + 2 * pad),
    },
    rooms,
    walls,
    items,
  }
}

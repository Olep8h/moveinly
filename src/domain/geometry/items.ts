// Furniture items: a rectangular footprint around a centre point, turned by a rotation.
import { wallPolygon } from './freeWall'
import { polygonContainsPoint } from './polygon'
import { roomWalls } from './walls'
import { dot, sub } from './vec'
import type { Point } from './vec'
import type { Item, PlanDocument } from '../plan/schema'

/** Shapes must overlap by more than this (millimetres) to collide: furniture standing flush does not. */
const OVERLAP_TOLERANCE = 0.5
/** Items on the floor no taller than this (a rug, a mat) do not get in the way: other things may stand on them. */
export const FLAT_ITEM_MAX_HEIGHT = 50

/** The placement of an item on the plan, structurally compatible with `Item` from the plan schema. */
export interface Footprint {
  x: number
  y: number
  width: number
  depth: number
  /** Degrees, clockwise on screen. */
  rotation: number
}

/** Brings an angle in degrees into [0, 360). */
export function normalizeRotation(degrees: number): number {
  return (((degrees % 360) + 360) % 360) + 0
}

/**
 * Corners of an item's footprint: [back left, back right, front right, front left].
 * Unturned, the width runs along X and the back edge is the one on top of the screen.
 */
export function itemPolygon(item: Footprint): Point[] {
  const angle = (item.rotation * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const halfWidth = item.width / 2
  const halfDepth = item.depth / 2
  return [
    [-halfWidth, -halfDepth],
    [halfWidth, -halfDepth],
    [halfWidth, halfDepth],
    [-halfWidth, halfDepth],
  ].map(([localX, localY]) => ({
    // Y grows down, so this turns clockwise on screen. Adding 0 turns -0 into 0.
    x: item.x + localX * cos - localY * sin + 0,
    y: item.y + localX * sin + localY * cos + 0,
  }))
}

/** Which side or corner of a footprint is being dragged: -1, 0 or 1 along its width (x) and its depth (y). */
export interface ResizeHandle {
  x: -1 | 0 | 1
  y: -1 | 0 | 1
}

/**
 * The footprint after dragging one of its sides or corners to a plan point.
 * The opposite side (or corner) stays where it is, so the centre moves by half the change.
 * Sizes are rounded to `step` and kept between `min` and `max`; the centre is rounded to millimetres.
 */
export function resizeFootprint(
  item: Footprint,
  handle: ResizeHandle,
  point: Point,
  options: { min: number; max: number; step: number },
): Pick<Footprint, 'x' | 'y' | 'width' | 'depth'> {
  const angle = (item.rotation * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  // The pointer in the item's own axes: x along its width, y along its depth.
  const offset = sub(point, item)
  const local = {
    x: offset.x * cos + offset.y * sin,
    y: -offset.x * sin + offset.y * cos,
  }

  /** New size and centre shift along one axis. */
  const along = (side: -1 | 0 | 1, size: number, pointer: number) => {
    if (side === 0) return { size, shift: 0 }
    const fixed = (-side * size) / 2
    const wanted = (pointer - fixed) * side
    const stepped = Math.round(wanted / options.step) * options.step
    const next = Math.min(options.max, Math.max(options.min, stepped))
    return { size: next, shift: (side * (next - size)) / 2 }
  }
  const width = along(handle.x, item.width, local.x)
  const depth = along(handle.y, item.depth, local.y)

  return {
    x: Math.round(item.x + width.shift * cos - depth.shift * sin) + 0,
    y: Math.round(item.y + width.shift * sin + depth.shift * cos) + 0,
    width: width.size,
    depth: depth.size,
  }
}

/** The extent of a polygon along an axis. */
function project(points: ReadonlyArray<Point>, axis: Point): [number, number] {
  let min = Infinity
  let max = -Infinity
  for (const point of points) {
    const value = dot(point, axis)
    if (value < min) min = value
    if (value > max) max = value
  }
  return [min, max]
}

/**
 * True when two convex polygons share an area (separating axis test). Touching edges or corners,
 * and overlaps thinner than half a millimetre, do not count.
 */
export function convexPolygonsOverlap(
  a: ReadonlyArray<Point>,
  b: ReadonlyArray<Point>,
): boolean {
  if (a.length < 3 || b.length < 3) return false
  for (const polygon of [a, b]) {
    for (let index = 0; index < polygon.length; index++) {
      const edge = sub(polygon[(index + 1) % polygon.length], polygon[index])
      const length = Math.hypot(edge.x, edge.y)
      if (length === 0) continue
      const axis = { x: -edge.y / length, y: edge.x / length }
      const [minA, maxA] = project(a, axis)
      const [minB, maxB] = project(b, axis)
      // A gap (or a mere touch) along any edge normal means the shapes are apart.
      if (Math.min(maxA, maxB) - Math.max(minA, minB) <= OVERLAP_TOLERANCE)
        return false
    }
  }
  return true
}

/** The item under a plan point; where items overlap, the one drawn last (on top) wins. */
export function findItemAt<T extends Footprint>(
  items: ReadonlyArray<T>,
  point: Point,
): T | null {
  for (let index = items.length - 1; index >= 0; index--) {
    if (polygonContainsPoint(itemPolygon(items[index]), point))
      return items[index]
  }
  return null
}

/** Lying on the floor and thin: a rug, a mat. A thin shelf up on the wall is not flat in this sense. */
function isFlat(item: Item): boolean {
  return item.elevation === 0 && item.height <= FLAT_ITEM_MAX_HEIGHT
}

/** True when two items take up the same space: their footprints overlap and so do their heights. */
function itemsCollide(a: Item, b: Item): boolean {
  if (isFlat(a) || isFlat(b)) return false
  const sharesHeight =
    a.elevation < b.elevation + b.height && b.elevation < a.elevation + a.height
  return sharesHeight && convexPolygonsOverlap(itemPolygon(a), itemPolygon(b))
}

/**
 * Ids of the items that cannot be where they are: they overlap another item
 * or stick into a wall (of a room, or a free one). In the order of `plan.items`.
 */
export function collidingItemIds(plan: PlanDocument): Set<string> {
  const walls = [
    ...plan.rooms.flatMap((room) =>
      roomWalls(room, plan.wallThickness).map((wall) => wall.polygon),
    ),
    ...plan.walls.map(wallPolygon),
  ]
  const polygons = plan.items.map(itemPolygon)
  const colliding = new Set<string>()
  plan.items.forEach((item, index) => {
    const hitsWall = walls.some((wall) =>
      convexPolygonsOverlap(polygons[index], wall),
    )
    const hitsItem = plan.items.some(
      (other, otherIndex) => otherIndex !== index && itemsCollide(item, other),
    )
    if (hitsWall || hitsItem) colliding.add(item.id)
  })
  return colliding
}

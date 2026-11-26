// Furniture items: a rectangular footprint around a centre point, turned by a rotation.
import { wallPolygon } from './freeWall'
import { polygonContainsPoint } from './polygon'
import { roomWalls } from './walls'
import { dot, sub } from './vec'
import type { Point } from './vec'
import type { Item, ItemShape, PlanDocument } from '../plan/schema'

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

/** A footprint with an outline that need not be the whole box: a furniture item, or a column. */
export interface ShapedFootprint extends Footprint {
  shape: ItemShape
}

/** Number of straight sides an ellipse is drawn and tested with: within a few millimetres for furniture sizes. */
const ELLIPSE_SIDES = 32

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

/** Turns points given in a footprint's own axes (x along the width, y from back to front) into plan points. */
function toPlan(
  footprint: Footprint,
  local: ReadonlyArray<readonly [number, number]>,
): Point[] {
  const angle = (footprint.rotation * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  return local.map(([localX, localY]) => ({
    x: footprint.x + localX * cos - localY * sin + 0,
    y: footprint.y + localX * sin + localY * cos + 0,
  }))
}

/**
 * The convex pieces a footprint is made of: one for a rectangle or an ellipse,
 * two rectangles for an L, three for a U. Overlap tests work on these.
 */
export function footprintParts(footprint: ShapedFootprint): Point[][] {
  const { shape } = footprint
  const halfWidth = footprint.width / 2
  const halfDepth = footprint.depth / 2

  if (shape.kind === 'ellipse') {
    return [
      toPlan(
        footprint,
        Array.from({ length: ELLIPSE_SIDES }, (_, index) => {
          // Starting at the back, so that the outline has a point exactly on each side of the box.
          const angle = (index / ELLIPSE_SIDES) * 2 * Math.PI - Math.PI / 2
          return [
            halfWidth * Math.cos(angle),
            halfDepth * Math.sin(angle),
          ] as const
        }),
      ),
    ]
  }
  if (shape.kind === 'l') {
    // The back strip runs the whole width; the block in front of it is on the side that is not cut.
    const notchTop = halfDepth - shape.cutDepth
    const [blockLeft, blockRight] =
      shape.cutSide === 'right'
        ? [-halfWidth, halfWidth - shape.cutWidth]
        : [-halfWidth + shape.cutWidth, halfWidth]
    return [
      toPlan(footprint, [
        [-halfWidth, -halfDepth],
        [halfWidth, -halfDepth],
        [halfWidth, notchTop],
        [-halfWidth, notchTop],
      ]),
      toPlan(footprint, [
        [blockLeft, notchTop],
        [blockRight, notchTop],
        [blockRight, halfDepth],
        [blockLeft, halfDepth],
      ]),
    ]
  }
  if (shape.kind === 'u') {
    // The back part runs the whole width; an arm comes forward from it on each side.
    const seatFront = -halfDepth + shape.seatDepth
    const inner = halfWidth - shape.armWidth
    return [
      toPlan(footprint, [
        [-halfWidth, -halfDepth],
        [halfWidth, -halfDepth],
        [halfWidth, seatFront],
        [-halfWidth, seatFront],
      ]),
      toPlan(footprint, [
        [-halfWidth, seatFront],
        [-inner, seatFront],
        [-inner, halfDepth],
        [-halfWidth, halfDepth],
      ]),
      toPlan(footprint, [
        [inner, seatFront],
        [halfWidth, seatFront],
        [halfWidth, halfDepth],
        [inner, halfDepth],
      ]),
    ]
  }
  return [itemPolygon(footprint)]
}

/** The outline of a footprint as one closed point list, starting at its back left. For drawing. */
export function footprintOutline(footprint: ShapedFootprint): Point[] {
  const { shape } = footprint
  const halfWidth = footprint.width / 2
  const halfDepth = footprint.depth / 2
  if (shape.kind === 'u') {
    const seatFront = -halfDepth + shape.seatDepth
    const inner = halfWidth - shape.armWidth
    return toPlan(footprint, [
      [-halfWidth, -halfDepth],
      [halfWidth, -halfDepth],
      [halfWidth, halfDepth],
      [inner, halfDepth],
      [inner, seatFront],
      [-inner, seatFront],
      [-inner, halfDepth],
      [-halfWidth, halfDepth],
    ])
  }
  if (shape.kind !== 'l') return footprintParts(footprint)[0]
  const notchTop = halfDepth - shape.cutDepth
  return toPlan(
    footprint,
    shape.cutSide === 'right'
      ? [
          [-halfWidth, -halfDepth],
          [halfWidth, -halfDepth],
          [halfWidth, notchTop],
          [halfWidth - shape.cutWidth, notchTop],
          [halfWidth - shape.cutWidth, halfDepth],
          [-halfWidth, halfDepth],
        ]
      : [
          [-halfWidth, -halfDepth],
          [halfWidth, -halfDepth],
          [halfWidth, halfDepth],
          [-halfWidth + shape.cutWidth, halfDepth],
          [-halfWidth + shape.cutWidth, notchTop],
          [-halfWidth, notchTop],
        ],
  )
}

/** True when a plan point is on the footprint itself, not merely inside its box. */
export function footprintContainsPoint(
  footprint: ShapedFootprint,
  point: Point,
): boolean {
  return footprintParts(footprint).some((part) =>
    polygonContainsPoint(part, point),
  )
}

/** True when two footprints share an area, whatever their shapes. */
export function footprintsOverlap(
  a: ShapedFootprint,
  b: ShapedFootprint,
): boolean {
  const partsB = footprintParts(b)
  return footprintParts(a).some((partA) =>
    partsB.some((partB) => convexPolygonsOverlap(partA, partB)),
  )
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
export function findItemAt<T extends ShapedFootprint>(
  items: ReadonlyArray<T>,
  point: Point,
): T | null {
  for (let index = items.length - 1; index >= 0; index--) {
    if (footprintContainsPoint(items[index], point)) return items[index]
  }
  return null
}

/** Lying on the floor and thin: a rug, a mat. A thin shelf up on the wall is not flat in this sense. */
function isFlat(item: Item): boolean {
  return item.elevation === 0 && item.height <= FLAT_ITEM_MAX_HEIGHT
}

/** True when two items take up the same space: their footprints overlap and so do their heights. */
export function itemsCollide(a: Item, b: Item): boolean {
  if (isFlat(a) || isFlat(b)) return false
  if (a.ignoreOverlap || b.ignoreOverlap) return false
  if (fitsUnder(a, b) || fitsUnder(b, a)) return false
  return footprintsOverlap(a, b)
}

/**
 * True when one item is wholly below the space another takes up: it stands under it (a stool
 * under a table: the table has room under it), or the other stands on it or hangs over it.
 * Of a chair only the seat has to fit: its back stays behind the table.
 */
function fitsUnder(lower: Item, upper: Item): boolean {
  // Wholly below it: the other stands on it or hangs over it.
  if (lower.elevation + lower.height <= upper.elevation) return true
  // Or under its top, in the room it has there. That room is for what belongs under a table:
  // a seat, or something clearly smaller than the table. A bed is not under a desk because
  // the desk has legs.
  if (!upper.clearanceUnder) return false
  const isSmall = lower.width * lower.depth < (upper.width * upper.depth) / 2
  if (lower.seatHeight === undefined && !isSmall) return false
  const top = lower.elevation + (lower.seatHeight ?? lower.height)
  return top <= upper.elevation + upper.clearanceUnder
}

/**
 * Ids of the items that cannot be where they are: they overlap another item
 * or stick into a wall (of a room, or a free one) or a column. In the order of `plan.items`.
 */
export function collidingItemIds(plan: PlanDocument): Set<string> {
  const obstacles = buildingObstacles(plan)
  const parts = plan.items.map(footprintParts)
  const colliding = new Set<string>()
  plan.items.forEach((item, index) => {
    // The user's word that this one is fine where it is.
    if (item.ignoreOverlap) return
    const hitsBuilding = obstacles.some((obstacle) =>
      parts[index].some((part) => convexPolygonsOverlap(part, obstacle)),
    )
    const hitsItem = plan.items.some(
      (other, otherIndex) => otherIndex !== index && itemsCollide(item, other),
    )
    if (hitsBuilding || hitsItem) colliding.add(item.id)
  })
  return colliding
}

/**
 * Everything of the building an item can run into, as convex pieces: walls of rooms
 * (railings too, not open edges), free walls, and columns.
 */
export function buildingObstacles(plan: PlanDocument): Point[][] {
  return [
    ...plan.rooms.flatMap((room) =>
      roomWalls(room, plan.wallThickness)
        .filter((wall) => wall.thickness > 0)
        .map((wall) => wall.polygon),
    ),
    ...plan.walls.map(wallPolygon),
    ...plan.structures.flatMap(footprintParts),
  ]
}

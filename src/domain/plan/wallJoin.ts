// Drawing a wall up to another wall: straightening its direction and ending it exactly on the
// face it almost reaches.
import { roomWalls } from '../geometry/walls'
import { wallPolygon } from '../geometry/freeWall'
import { closestPointOnSegment } from '../geometry/segment'
import {
  add,
  cross,
  distance,
  dot,
  normalize,
  roundPoint,
  scale,
  sub,
} from '../geometry/vec'
import type { Segment } from '../geometry/segment'
import type { Point } from '../geometry/vec'
import type { PlanDocument } from './schema'

/** A face a wall can end on. `isInner` marks the inner contour of a room: the face its floor ends at. */
export interface WallFace extends Segment {
  isInner?: boolean
}

/**
 * Every face a wall can end on: the inner contour of the rooms, the outer faces of their walls,
 * and the sides and ends of free walls. `excludeWallId` is the free wall being drawn or edited.
 */
export function wallFaces(
  plan: PlanDocument,
  excludeWallId?: string,
): WallFace[] {
  return [
    ...plan.rooms.flatMap((room) =>
      roomWalls(room, plan.wallThickness).flatMap((wall): WallFace[] => {
        const [start, end, outerEnd, outerStart] = wall.polygon
        const inner = { a: start, b: end, isInner: true }
        return wall.thickness > 0
          ? [inner, { a: outerStart, b: outerEnd }]
          : [inner]
      }),
    ),
    ...plan.walls
      .filter((wall) => wall.id !== excludeWallId)
      .flatMap((wall) => {
        const outline = wallPolygon(wall)
        return outline.map((point, index) => ({
          a: point,
          b: outline[(index + 1) % outline.length],
        }))
      }),
  ]
}

const COMPASS: ReadonlyArray<Point> = [
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 0, y: -1 },
  ...[
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ].map(([x, y]) => ({ x: x * Math.SQRT1_2, y: y * Math.SQRT1_2 })),
]

/**
 * Straightens a wall drawn from `start` to `point`: when its end is within `tolerance`
 * millimetres of a horizontal, vertical or 45 degree line through its start, the end goes onto
 * that line. `along` adds directions to straighten to, each with the direction square to it:
 * the wall the new one starts from. Other walls are returned as they are.
 */
export function snapWallAngle(
  start: Point,
  point: Point,
  tolerance: number,
  along: ReadonlyArray<Point> = [],
): Point {
  const offset = sub(point, start)
  const directions = [
    ...COMPASS,
    ...along.flatMap((given) => {
      const unit = normalize(given)
      const square = { x: -unit.y, y: unit.x }
      return [unit, scale(unit, -1), square, scale(square, -1)]
    }),
  ]
  let best: { unit: Point; reach: number; miss: number } | null = null
  for (const unit of directions) {
    const reach = dot(unit, offset)
    if (reach <= 0) continue
    const miss = Math.abs(cross(unit, offset))
    if (miss <= tolerance && (best === null || miss < best.miss - 1e-9))
      best = { unit, reach, miss }
  }
  if (!best || best.miss === 0) return point
  return {
    x: start.x + best.unit.x * best.reach + 0,
    y: start.y + best.unit.y * best.reach + 0,
  }
}

/** The faces a point lies on (within a millimetre or so), as directions. */
export function faceDirectionsAt(
  faces: ReadonlyArray<WallFace>,
  point: Point,
): Point[] {
  return faces
    .filter((face) => distance(closestPointOnSegment(point, face), point) < 1.5)
    .map((face) => normalize(sub(face.b, face.a)))
}

/**
 * Where a wall should end so that it meets a face exactly. With a `start`, the wall keeps its
 * direction and is made longer or shorter, by no more than `tolerance` millimetres, to end on
 * the first face it meets on its way: coming from inside a room that is the room's side of the
 * wall, also when the pointer is let go inside that wall. Without a `start` (the first point of
 * a wall), the point goes onto the nearest face within `tolerance`, the inside of a room first.
 * Null when no face is that close. Rounded to millimetres.
 */
export function joinWallEnd(
  faces: ReadonlyArray<WallFace>,
  start: Point | null,
  point: Point,
  tolerance: number,
): Point | null {
  if (!start) {
    let nearest: { at: Point; gap: number; isInner: boolean } | null = null
    for (const face of faces) {
      const at = closestPointOnSegment(point, face)
      const gap = distance(at, point)
      if (gap > tolerance) continue
      const isInner = face.isInner === true
      const isBetter =
        nearest === null ||
        (isInner && !nearest.isInner) ||
        (isInner === nearest.isInner && gap < nearest.gap)
      if (isBetter) nearest = { at, gap, isInner }
    }
    return nearest ? roundPoint(nearest.at) : null
  }

  const length = distance(start, point)
  if (length === 0) return null
  const direction = scale(sub(point, start), 1 / length)
  let first: number | null = null
  for (const face of faces) {
    const side = sub(face.b, face.a)
    const across = cross(direction, side)
    // A face running the same way as the wall is not one it runs into.
    if (Math.abs(across) < 1e-9) continue
    const toFace = sub(face.a, start)
    const reach = cross(toFace, side) / across
    const share = cross(toFace, direction) / across
    // Not the face the wall starts on, and within the face (a hair past its ends is fine).
    if (reach < 1 || share < -1e-6 || share > 1 + 1e-6) continue
    if (Math.abs(reach - length) > tolerance) continue
    if (first === null || reach < first) first = reach
  }
  return first === null ? null : roundPoint(add(start, scale(direction, first)))
}

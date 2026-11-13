// Free walls and partitions: stored as a centre line with a thickness (see `wallSchema`).
import {
  add,
  cross,
  distance,
  dot,
  normalize,
  roundPoint,
  scale,
  sub,
} from './vec'
import type { Point } from './vec'

/** Thickness given to a new free wall: a typical interior partition. */
export const DEFAULT_PARTITION_THICKNESS = 100

/** The geometry of a free wall, structurally compatible with `Wall` from the plan schema. */
export interface WallLine {
  a: Point
  b: Point
  thickness: number
}

export function wallCentreLength(wall: { a: Point; b: Point }): number {
  return distance(wall.a, wall.b)
}

/**
 * Outline of a free wall: [a left, b left, b right, a right], "left" being the left-hand side
 * of the direction a -> b as seen on screen. Empty for a wall without length.
 */
export function wallPolygon(wall: WallLine): Point[] {
  const direction = normalize(sub(wall.b, wall.a))
  if (direction.x === 0 && direction.y === 0) return []
  const half = scale({ x: direction.y, y: -direction.x }, wall.thickness / 2)
  return [
    add(wall.a, half),
    add(wall.b, half),
    sub(wall.b, half),
    sub(wall.a, half),
  ].map((point) => ({ x: point.x + 0, y: point.y + 0 }))
}

/** Sets the length of a wall: the start and the direction stay, the end moves (rounded to millimetres). */
export function resizeWall<T extends WallLine>(wall: T, lengthMm: number): T {
  const direction = normalize(sub(wall.b, wall.a))
  if (direction.x === 0 && direction.y === 0) return wall
  return { ...wall, b: roundPoint(add(wall.a, scale(direction, lengthMm))) }
}

/**
 * The free wall under a plan point; where walls cross, the one drawn last (on top) wins.
 * `tolerance` (millimetres) widens every wall, so a thin one can still be picked.
 */
export function findWallAt<T extends WallLine>(
  walls: ReadonlyArray<T>,
  point: Point,
  tolerance = 0,
): T | null {
  for (let index = walls.length - 1; index >= 0; index--) {
    const wall = walls[index]
    const length = wallCentreLength(wall)
    if (length === 0) continue
    const direction = scale(sub(wall.b, wall.a), 1 / length)
    const offset = sub(point, wall.a)
    const along = dot(offset, direction)
    const across = Math.abs(cross(direction, offset))
    if (
      along >= -tolerance &&
      along <= length + tolerance &&
      across <= wall.thickness / 2 + tolerance
    )
      return wall
  }
  return null
}

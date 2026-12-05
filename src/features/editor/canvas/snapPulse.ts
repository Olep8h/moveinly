// A3 (`docs/DESIGN.md`, "Motion"): when a piece of furniture being dragged catches a wall, a corner or
// a neighbour, the side that caught it shows a brief pulse (`SnapPulse`). Pure: which sides, where.
import type { Point } from '#/domain'

export interface Axes {
  x: boolean
  y: boolean
}

/** A side of the box, from one end to the other, in plan millimetres. */
export type Segment = [Point, Point]

/** A pulse is held 150 ms and fades in 400 ms (`@keyframes snap-pulse`), then goes. */
export const SNAP_PULSE_MS = 550

/** How near a side must be to a line to be on it, in millimetres (snapping rounds to whole ones). */
const ON_LINE = 0.5

/** The axes the drag has caught now and had not caught a step before. */
export function newlyCaught(before: Axes, now: Axes): Axes {
  return { x: now.x && !before.x, y: now.y && !before.y }
}

/**
 * The sides of `box` that lie on one of the target lines, for the axes in `caught`: a side across X
 * (left or right) for `x`, along X (top or bottom) for `y`.
 */
export function caughtSides(
  box: { minX: number; maxX: number; minY: number; maxY: number },
  targets: { xs: ReadonlyArray<number>; ys: ReadonlyArray<number> },
  caught: Axes,
): Segment[] {
  const onLine = (value: number, lines: ReadonlyArray<number>) =>
    lines.some((line) => Math.abs(line - value) <= ON_LINE)
  const sides: Segment[] = []
  if (caught.x)
    for (const x of [box.minX, box.maxX])
      if (onLine(x, targets.xs))
        sides.push([
          { x, y: box.minY },
          { x, y: box.maxY },
        ])
  if (caught.y)
    for (const y of [box.minY, box.maxY])
      if (onLine(y, targets.ys))
        sides.push([
          { x: box.minX, y },
          { x: box.maxX, y },
        ])
  return sides
}

/** How far past the touching side the pulse runs along the wall, at each end (mm). */
export const PULSE_REACH_MM = 150

/**
 * The pulse's line: the side that caught, carried along its own line (the wall's face) by `reach`
 * at each end, so it reads as the wall lighting up rather than the piece's own edge.
 */
export function alongWall(
  side: readonly [Point, Point],
  reach: number,
): Segment {
  const [from, to] = side
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  if (length === 0) return [from, to]
  const ux = (to.x - from.x) / length
  const uy = (to.y - from.y) / length
  return [
    { x: from.x - ux * reach, y: from.y - uy * reach },
    { x: to.x + ux * reach, y: to.y + uy * reach },
  ]
}

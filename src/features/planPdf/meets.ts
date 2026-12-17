import type { Point } from '#/domain'

/** On paper a touch, or an overlap nobody can see, is no meeting, mm. */
const UNSEEN = 0.05

function extent(points: ReadonlyArray<Point>, axis: Point): [number, number] {
  const along = points.map((point) => point.x * axis.x + point.y * axis.y)
  return [Math.min(...along), Math.max(...along)]
}

/** True when two convex outlines on the sheet lie over each other; a line is an outline of two points. */
export function meets(
  a: ReadonlyArray<Point>,
  b: ReadonlyArray<Point>,
): boolean {
  return [a, b].every((outline) =>
    outline.every((point, index) => {
      const next = outline[(index + 1) % outline.length]
      const length = Math.hypot(next.x - point.x, next.y - point.y)
      if (length === 0) return true
      const axis = {
        x: (point.y - next.y) / length,
        y: (next.x - point.x) / length,
      }
      const [minA, maxA] = extent(a, axis)
      const [minB, maxB] = extent(b, axis)
      return maxA > minB + UNSEEN && maxB > minA + UNSEEN
    }),
  )
}

import type { Point } from '#/domain'

/** An SVG path through points, closed. */
export function closedPath(points: ReadonlyArray<Point>): string {
  return (
    points
      .map(
        (p, index) =>
          `${index === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`,
      )
      .join('') + 'Z'
  )
}

/** An SVG path through points, open. */
export function openPath(points: ReadonlyArray<Point>): string {
  return points
    .map(
      (p, index) =>
        `${index === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`,
    )
    .join('')
}

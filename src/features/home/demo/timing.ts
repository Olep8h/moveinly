import type { Point } from '#/domain'

/** A span of a demo, ms from its start. */
export interface Span {
  from: number
  to: number
}

export const easeInOut = (share: number) =>
  share < 0.5 ? 2 * share * share : 1 - (-2 * share + 2) ** 2 / 2

/** How far through the span `ms` is, 0 before it and 1 after it. */
export const shareOf = (ms: number, span: Span) =>
  Math.min(1, Math.max(0, (ms - span.from) / (span.to - span.from)))

export const between = (a: Point, b: Point, share: number): Point => ({
  x: Math.round(a.x + (b.x - a.x) * share),
  y: Math.round(a.y + (b.y - a.y) * share),
})

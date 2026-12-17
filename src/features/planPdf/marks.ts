// The little numbers on the furniture and the letters at the doors and windows, which the lists
// beside the drawing go by.
import { FONT, INK } from './sheet'
import type { Point } from '#/domain'
import type { SheetShape } from './sheet'

export const MARK_RADIUS = 2.1
const APART = 2 * MARK_RADIUS + 0.4
/** Round the place, nearest first: where a mark goes when its own place is taken. */
const WAYS = [0, 180, 90, 270, 45, 225, 135, 315]

/**
 * Where the marks go: each at its own place unless another mark is there (a lamp on a table),
 * then beside it.
 */
export function spreadMarks(
  wanted: ReadonlyArray<Point>,
  taken: ReadonlyArray<Point> = [],
): Point[] {
  const placed: Point[] = [...taken]
  const isFree = (point: Point) =>
    placed.every(
      (other) =>
        Math.hypot(other.x - point.x, other.y - point.y) >= APART - 1e-6,
    )
  return wanted.map((point) => {
    const candidates = [point]
    for (let ring = 1; ring <= 3; ring++)
      for (const way of WAYS) {
        const angle = (way * Math.PI) / 180
        candidates.push({
          x: point.x + Math.cos(angle) * APART * ring,
          y: point.y + Math.sin(angle) * APART * ring,
        })
      }
    const chosen = candidates.find(isFree) ?? point
    placed.push(chosen)
    return chosen
  })
}

/** The square a mark stands in. */
export function markOutline({ x, y }: Point): Point[] {
  const r = MARK_RADIUS
  return [
    { x: x - r, y: y - r },
    { x: x + r, y: y - r },
    { x: x + r, y: y + r },
    { x: x - r, y: y + r },
  ]
}

/** A, B ... Z, then A2, B2 ... */
export function letterOf(index: number): string {
  const letter = String.fromCharCode(65 + (index % 26))
  const round = Math.floor(index / 26)
  return round === 0 ? letter : `${letter}${round + 1}`
}

/** A mark: white in a dark ring for furniture, dark with a white letter for an opening. */
export function drawMark(
  text: string,
  at: Point,
  look: 'item' | 'opening',
): SheetShape[] {
  const isItem = look === 'item'
  return [
    {
      kind: 'circle',
      ...at,
      radius: MARK_RADIUS,
      fill: isItem ? INK.paper : INK.mark,
      stroke: INK.mark,
      width: 0.2,
    },
    {
      kind: 'text',
      text,
      ...at,
      size: text.length > 2 ? FONT.small * 0.75 : FONT.small,
      weight: 'bold',
      color: isItem ? INK.mark : INK.paper,
      align: 'center',
    },
  ]
}

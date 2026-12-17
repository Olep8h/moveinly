import { INK } from './sheet'
import type { Point } from '#/domain'
import type { MeasureText, SheetShape } from './sheet'

export type TextShape = Extract<SheetShape, { kind: 'text' }>

/** The room a text takes on the sheet, a little more than its letters. */
export function groundOf(text: TextShape, measure: MeasureText): Point[] {
  const halfWidth = measure(text.text, text.size, text.weight) / 2 + 0.4
  const halfHeight = text.size * 0.55
  const angle = ((text.angle ?? 0) * Math.PI) / 180
  const corner = (dx: number, dy: number): Point => ({
    x: text.x + dx * Math.cos(angle) - dy * Math.sin(angle),
    y: text.y + dx * Math.sin(angle) + dy * Math.cos(angle),
  })
  return [
    corner(-halfWidth, -halfHeight),
    corner(halfWidth, -halfHeight),
    corner(halfWidth, halfHeight),
    corner(-halfWidth, halfHeight),
  ]
}

/** A text on a pale ground, so it reads over a piece of furniture. */
export function backedText(
  text: TextShape,
  measure: MeasureText,
): SheetShape[] {
  return [
    { kind: 'polygon', points: groundOf(text, measure), fill: INK.paper },
    text,
  ]
}

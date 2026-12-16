// Typing an exact length while a wall or a room is being drawn. Pure.
import { parseLengthToMm, vec } from '#/domain'
import type { Point } from '#/domain'

/** What the digit row of a Czech keyboard types without Shift, from 1 to 0. */
const CZECH_ROW = '+ěščřžýáíé'

/** The digit a key means, also on a Czech keyboard, whose digit row types letters; null for other keys. */
export function digitOf(event: { key: string; code: string }): string | null {
  if (/^\d$/.test(event.key)) return event.key
  return /^Digit(\d)$/.exec(event.code)?.[1] ?? null
}

/** The text with the letters of the Czech digit row as the digits they stand for. */
export const withDigits = (text: string): string =>
  text.replace(/[+ěščřžýáíé]/g, (letter) =>
    String((CZECH_ROW.indexOf(letter) + 1) % 10),
  )

const parse = (text: string): number | null =>
  parseLengthToMm(text, 'cm', { min: 1 })

/**
 * Where the second end goes for what was typed, in centimetres: so far from `start` towards the
 * pointer, or for a rectangle its two sides ("400 × 300"). Null when it is not a length.
 */
export function typedEnd(
  shape: 'line' | 'rect',
  start: Point,
  pointer: Point,
  text: string,
): Point | null {
  const offset = vec.sub(pointer, start)
  if (shape === 'line') {
    const length = parse(text)
    if (length === null) return null
    const direction =
      vec.length(offset) === 0 ? { x: 1, y: 0 } : vec.normalize(offset)
    return vec.roundPoint(vec.add(start, vec.scale(direction, length)))
  }
  const sides = text
    .trim()
    .split(/\s*[x×*]\s*|\s+/i)
    .map(parse)
  const [width, depth] = sides
  if (sides.length !== 2 || width === null || depth === null) return null
  return {
    x: start.x + (offset.x < 0 ? -width : width),
    y: start.y + (offset.y < 0 ? -depth : depth),
  }
}

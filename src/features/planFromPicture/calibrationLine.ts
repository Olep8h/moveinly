// The line the person marks on the sheet to set its scale: two clicks, or the keyboard (a line
// placed across the middle, each end moved with the arrow keys). In the sheet's pixels. Pure.
import type { Point } from '#/domain'
import type { Size } from './tiles'

export interface MarkedLine {
  a: Point | null
  b: Point | null
}

export const NO_LINE: MarkedLine = { a: null, b: null }

/** A click: the first end, then the second; a third click starts a new line. */
export function clickLine(line: MarkedLine, at: Point): MarkedLine {
  if (line.a === null || line.b !== null) return { a: at, b: null }
  if (line.a.x === at.x && line.a.y === at.y) return line
  return { a: line.a, b: at }
}

/** A line across the middle third of the sheet, for the keyboard. */
export function middleLine(sheet: Size): MarkedLine {
  const y = Math.round(sheet.height / 2)
  return {
    a: { x: Math.round(sheet.width / 3), y },
    b: { x: Math.round((sheet.width * 2) / 3), y },
  }
}

/** How far an arrow key moves an end: a 400th of the sheet's long side, ten times with Shift. */
export function endStep(sheet: Size, shift: boolean): number {
  const step = Math.max(
    1,
    Math.round(Math.max(sheet.width, sheet.height) / 400),
  )
  return shift ? step * 10 : step
}

/** An end moved by an arrow key, kept on the sheet; null for any other key. */
export function moveEnd(
  point: Point,
  key: string,
  step: number,
  sheet: Size,
): Point | null {
  const delta: Record<string, Point> = {
    ArrowLeft: { x: -step, y: 0 },
    ArrowRight: { x: step, y: 0 },
    ArrowUp: { x: 0, y: -step },
    ArrowDown: { x: 0, y: step },
  }
  const d = delta[key] as Point | undefined
  if (!d) return null
  return {
    x: Math.min(sheet.width, Math.max(0, point.x + d.x)),
    y: Math.min(sheet.height, Math.max(0, point.y + d.y)),
  }
}

export const isComplete = (line: MarkedLine): line is { a: Point; b: Point } =>
  line.a !== null && line.b !== null

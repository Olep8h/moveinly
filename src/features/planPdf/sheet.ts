// A sheet of the printed plan as plain data, in millimetres of paper: what to draw, not how. The
// PDF library is known to `renderPdf.ts` alone, so another one (or a picture on the screen)
// needs no change to what the sheets hold.
import type { Point } from '#/domain'

export type FontWeight = 'regular' | 'bold'

export type SheetShape =
  | {
      kind: 'polygon'
      points: Point[]
      fill?: string
      stroke?: string
      /** Line width, mm. */
      width?: number
    }
  | { kind: 'line'; points: Point[]; stroke: string; width: number }
  | {
      kind: 'circle'
      x: number
      y: number
      radius: number
      fill: string
      stroke: string
      width: number
    }
  | {
      kind: 'text'
      text: string
      /** The anchor by `align` across; down the sheet, the middle of the letters. */
      x: number
      y: number
      /** Height of the font, mm. */
      size: number
      weight: FontWeight
      color: string
      align: 'left' | 'center' | 'right'
      /** Degrees, clockwise as seen on the sheet, about the anchor. */
      angle?: number
      /** A link to open when the text is clicked. */
      href?: string
    }

export interface Sheet {
  /** Paper size as it is turned, mm. */
  width: number
  height: number
  shapes: SheetShape[]
}

/** A part of a sheet, mm. */
export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** How wide a text is, mm: the font's own widths, or a guess in tests. */
export type MeasureText = (
  text: string,
  size: number,
  weight: FontWeight,
) => number

/** Colours that stay apart in a black and white print. */
export const INK = {
  text: '#1f1f1f',
  muted: '#6b6b6b',
  wall: '#4a4a4a',
  line: '#8a8a8a',
  item: '#f3f1ec',
  itemEdge: '#8d877c',
  dimension: '#1d5fa8',
  mark: '#1f1f1f',
  paper: '#ffffff',
} as const

/** Font heights, mm (1 mm is 2.83 points). */
export const FONT = {
  title: 5.2,
  heading: 3.6,
  body: 3,
  small: 2.6,
  dimension: 2.5,
} as const

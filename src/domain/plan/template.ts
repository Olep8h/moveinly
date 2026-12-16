// A plan from what stands in a flat's contract: one box of its area, to be divided with walls
// (owner, 2026-12-16: a guessed layout would only have to be undone). The area is everything
// inside the outer walls, the inner walls' footprint included (decree 366/2013, § 3), which is
// the inner contour of the box.
import { createEmptyPlan, createRectRoom } from './factory'
import type { PlanDocument } from './schema'

export const MIN_FLAT_AREA_M2 = 15
export const MAX_FLAT_AREA_M2 = 300
/** No side of a flat is shorter than this, mm: what is left is a corridor. */
export const MIN_FLAT_SIDE = 2000

const MM2_PER_M2 = 1_000_000
/** Without a width the box is 4 : 3. */
const USUAL_RATIO = 4 / 3
/** The width goes in steps of this, mm, so it is a number one would say; the depth follows the area. */
const WIDTH_STEP = 10

/** The widths a flat of this area can have with neither side under `MIN_FLAT_SIDE`, mm. */
export function flatWidthRange(areaM2: number): { min: number; max: number } {
  return {
    min: MIN_FLAT_SIDE,
    max: Math.floor((areaM2 * MM2_PER_M2) / MIN_FLAT_SIDE),
  }
}

/** The sides of the box, whole millimetres: the width asked for (held in its range) or the usual one. */
export function flatSides(
  areaM2: number,
  width?: number,
): { width: number; depth: number } {
  const area = areaM2 * MM2_PER_M2
  const { min, max } = flatWidthRange(areaM2)
  const asked = width ?? Math.sqrt(area * USUAL_RATIO)
  const stepped = Math.round(asked / WIDTH_STEP) * WIDTH_STEP
  const held = Math.min(Math.max(stepped, min), max)
  return { width: held, depth: Math.round(area / held) }
}

const AREA = /^(\d{1,3}(?:[.,]\d{1,2})?)\s*(?:m²|m2)?$/i

/** An area as people write it, in square metres; null when it is none, or not a flat's. */
export function parseFlatArea(text: string): number | null {
  const match = AREA.exec(text.trim())
  if (!match) return null
  const area = Number(match[1].replace(',', '.'))
  return area >= MIN_FLAT_AREA_M2 && area <= MAX_FLAT_AREA_M2 ? area : null
}

/**
 * How many rooms, the Czech way: `n+kk` has the kitchen in the living room, `n+1` one of its own.
 * English names the same thing by bedrooms (a studio is `1+kk`).
 */
export const LAYOUTS = [
  '1+kk',
  '1+1',
  '2+kk',
  '2+1',
  '3+kk',
  '3+1',
  '4+kk',
  '4+1',
  '5+kk',
  'other',
] as const
export type Layout = (typeof LAYOUTS)[number]

export const LAYOUT_ROOMS = [
  'living-kitchen',
  'living',
  'kitchen',
  'bedroom',
  'bathroom',
  'hall',
] as const
export type LayoutRoom = (typeof LAYOUT_ROOMS)[number]

/** The rooms a layout implies, in the order one names them; none for `other`. */
export function roomsOfLayout(layout: Layout): LayoutRoom[] {
  if (layout === 'other') return []
  const bedrooms = Number(layout[0]) - 1
  return [
    ...(layout.endsWith('kk')
      ? (['living-kitchen'] as const)
      : (['living', 'kitchen'] as const)),
    ...Array.from({ length: bedrooms }, () => 'bedroom' as const),
    'bathroom',
    'hall',
  ]
}

/** An ordinary plan with one ordinary room: the flat's box, to be divided. */
export function templatePlan(input: {
  areaM2: number
  /** The flat's inner width, mm; the usual shape without it. */
  width?: number
  /** mm. */
  ceilingHeight: number
  name: string
}): PlanDocument {
  return {
    ...createEmptyPlan(),
    ceilingHeight: input.ceilingHeight,
    rooms: [
      createRectRoom({
        x: 0,
        y: 0,
        ...flatSides(input.areaM2, input.width),
        name: input.name,
      }),
    ],
  }
}

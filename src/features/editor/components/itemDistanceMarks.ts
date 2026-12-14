// How far a piece is from the wall on each of its sides, as lines and numbers on the canvas.
import {
  boundingBox,
  clearances,
  formatLength,
  itemPolygon,
  mmToPx,
} from '#/domain'
import type { Item, PlanDocument, Point, Side, Viewport } from '#/domain'

/** A distance shorter than this on screen is not written out: there is no room for the number. */
const MIN_LABELLED_PX = 34

const SIDES: ReadonlyArray<Side> = ['left', 'right', 'top', 'bottom']

export interface DistanceMark {
  side: Side
  isAcross: boolean
  /** From the middle of the piece's side to the wall it faces, in canvas pixels. */
  from: Point
  to: Point
  /** Where the number stands. */
  middle: Point
  text: string
}

/** The marks of a piece, from its `clearances` (worked out apart: they do not change with the view). */
export function itemDistanceMarks(
  item: Item,
  around: ReturnType<typeof clearances>,
  viewport: Viewport,
  locale: string,
): DistanceMark[] {
  const box = boundingBox(itemPolygon(item))
  if (!box) return []
  return SIDES.flatMap((side) => {
    const clearance = around[side]
    if (!clearance || clearance.distance * viewport.scale < MIN_LABELLED_PX)
      return []
    const isAcross = side === 'left' || side === 'right'
    const from = mmToPx(
      isAcross
        ? { x: side === 'left' ? box.minX : box.maxX, y: item.y }
        : { x: item.x, y: side === 'top' ? box.minY : box.maxY },
      viewport,
    )
    const to = mmToPx(
      isAcross
        ? { x: clearance.at, y: item.y }
        : { x: item.x, y: clearance.at },
      viewport,
    )
    return [
      {
        side,
        isAcross,
        from,
        to,
        middle: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 },
        text: formatLength(clearance.distance, { unit: 'cm', locale }),
      },
    ]
  })
}

/** The marks of the selected piece on a plan; none when it is not a piece. */
export function selectedDistanceMarks(
  plan: PlanDocument,
  selection: { kind: string; id: string } | null,
  viewport: Viewport,
  locale: string,
): DistanceMark[] {
  const item =
    selection?.kind === 'item'
      ? plan.items.find((entry) => entry.id === selection.id)
      : undefined
  return item
    ? itemDistanceMarks(item, clearances(plan, item), viewport, locale)
    : []
}

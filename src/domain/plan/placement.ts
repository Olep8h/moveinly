// Where an item goes when a product is chosen for it (C4, decision of 2026-11-30): it stays
// where it is when the product stands there (its back where the stand-in's back is); otherwise it
// moves by the smallest distance that makes the product stand (`fitsInPlace`), never turned.
// The person is told how far and away from what.
import { fitsInPlace } from './fitsInPlace'
import { itemFrame } from './freeSpaceLimits'
import { backAligned, clashesOf, isClear, productItem } from './productPlace'
import type { Clashes, ProductBox } from './productPlace'
import type { Point } from '../geometry/vec'
import type { Item, ItemShape, PlanDocument } from './schema'

export interface Placement {
  centre: Point
  /** How far the item moves, in mm; 0 when it stays. */
  moved: number
  /** What it moves away from: the first of door, window, item, wall it ran into; null when it stays. */
  awayFrom: 'door' | 'window' | 'item' | 'wall' | null
}

/** The stand-in's shape when the product's box can hold it (a corner or U sofa), else a rectangle. */
export function shapeFor(item: Item, size: ProductBox): ItemShape {
  const { shape } = item
  if (shape.kind === 'l')
    return shape.cutWidth < size.width && shape.cutDepth < size.depth
      ? shape
      : { kind: 'rect' }
  if (shape.kind === 'u')
    return shape.armWidth * 2 < size.width && shape.seatDepth < size.depth
      ? shape
      : { kind: 'rect' }
  return shape
}

function awayFromOf(clashes: Clashes): Placement['awayFrom'] {
  if (clashes.doorIds.length > 0) return 'door'
  if (clashes.windowIds.length > 0) return 'window'
  if (clashes.itemIds.length > 0) return 'item'
  return clashes.walls ? 'wall' : null
}

/** Where the item goes for this product; null when it fits nowhere or the item is unknown. */
export function placementFor(
  plan: PlanDocument,
  itemId: string,
  size: ProductBox,
): Placement | null {
  const item = plan.items.find((candidate) => candidate.id === itemId)
  if (!item || !(size.width > 0 && size.depth > 0)) return null
  const shape = shapeFor(item, size)
  const stands = (centre: Point) =>
    isClear(clashesOf(plan, productItem(item, size, centre, shape)))
  const base = backAligned(item, size.depth)
  const clashes = clashesOf(plan, productItem(item, size, base, shape))
  if (isClear(clashes)) return { centre: base, moved: 0, awayFrom: null }
  const fit = fitsInPlace(plan, itemId, size)
  if (!fit?.fits) return null
  // fitsInPlace may also recentre the product in depth (nothing behind it): the slide along the
  // width alone is the smaller move when it is enough.
  const frame = itemFrame(item)
  const slide = frame.toPlan({
    x: frame.toLocal(fit.centre).x,
    y: frame.toLocal(base).y,
  })
  const rounded = { x: Math.round(slide.x), y: Math.round(slide.y) }
  const centre = stands(rounded) ? rounded : fit.centre
  const moved = Math.round(Math.hypot(centre.x - base.x, centre.y - base.y))
  return moved === 0
    ? { centre: base, moved: 0, awayFrom: null }
    : { centre, moved, awayFrom: awayFromOf(clashes) }
}

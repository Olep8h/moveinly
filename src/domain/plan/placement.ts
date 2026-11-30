// Where an item goes when a product is chosen for it (C4, decision of 2026-11-30): it stays
// where it is when the product stands there (its back where the stand-in's back is); otherwise it
// moves by the smallest distance that makes the product stand (`fitsInPlace`), never turned.
// The person is told how far and away from what.
import { backAligned, clashesOf, isClear, productItem } from './ghost'
import { fitsInPlace } from './fitsInPlace'
import type { Clashes, ProductBox } from './ghost'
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
function shapeFor(item: Item, size: ProductBox): ItemShape {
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
  const base = backAligned(item, size.depth)
  const clashes = clashesOf(
    plan,
    productItem(item, size, base, shapeFor(item, size)),
  )
  if (isClear(clashes)) return { centre: base, moved: 0, awayFrom: null }
  const fit = fitsInPlace(plan, itemId, size)
  if (!fit?.fits) return null
  const moved = Math.round(
    Math.hypot(fit.centre.x - base.x, fit.centre.y - base.y),
  )
  return moved === 0
    ? { centre: base, moved: 0, awayFrom: null }
    : { centre: fit.centre, moved, awayFrom: awayFromOf(clashes) }
}

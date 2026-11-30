// The product's ghost on the plan (C4): its box where the item would land when chosen, and what
// it would run into there.
import { backAligned, clashesOf, productItem } from './productPlace'
import { placementFor } from './placement'
import type { Clashes, ProductBox } from './productPlace'
import type { ShapedFootprint } from '../geometry/items'
import type { PlanDocument } from './schema'

/**
 * The product's ghost in the stand-in's place: a rectangle (the shop's sizes are a box) where
 * `placementFor` puts the item, or with its back where the stand-in's is when it fits nowhere,
 * and what it clashes with there. Null for an unknown stand-in or a size that is not a positive number.
 */
export function ghostOf(
  plan: PlanDocument,
  itemId: string,
  size: ProductBox,
): { footprint: ShapedFootprint; clashes: Clashes } | null {
  const item = plan.items.find((candidate) => candidate.id === itemId)
  if (!item || !(size.width > 0 && size.depth > 0)) return null
  // Where the item would land when chosen, so the ghost is never somewhere else.
  const centre =
    placementFor(plan, itemId, size)?.centre ?? backAligned(item, size.depth)
  const product = productItem(item, size, centre, { kind: 'rect' })
  return {
    footprint: {
      x: product.x,
      y: product.y,
      width: product.width,
      depth: product.depth,
      rotation: product.rotation,
      shape: product.shape,
    },
    clashes: clashesOf(plan, product),
  }
}

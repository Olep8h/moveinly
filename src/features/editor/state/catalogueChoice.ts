// The one step of standing a catalogue product in its stand-in, shared by "Choose" in "Find in
// catalogue" and by a room's set ("Furnish within a budget"). It runs inside a history group the
// caller opens, so a whole set is one undo step.
import { ghostOf } from '#/domain'
import type { ProductBox } from '#/domain'
import type { GetState, ProductInput } from './types'

/** The product's box: the sides it states, the stand-in's own for a side it does not. */
export function boxOf(
  item: { width: number; depth: number; height: number },
  product: ProductInput,
): ProductBox {
  return {
    width: product.width ?? item.width,
    depth: product.depth ?? item.depth,
    height: product.height ?? item.height,
  }
}

/**
 * Adds the product, links it to the item, gives the item the product's size and puts it where
 * the ghost shows it on the plan as it is now. False when the plan refused the product (no room
 * for another one, not a sound product) or the item is not there; the caller takes back what the
 * group changed.
 */
export function standProduct(
  get: GetState,
  itemId: string,
  product: ProductInput,
): boolean {
  const { plan } = get()
  const item = plan.items.find((entry) => entry.id === itemId)
  if (!item) return false
  // The item lands where the ghost showed it.
  const landing = ghostOf(plan, itemId, boxOf(item, product))?.footprint ?? item
  if (get().addProduct(product, itemId) === null) return false
  get().setItemSizeFromProduct(itemId, true)
  const now = get().plan.items.find((entry) => entry.id === itemId)
  if (now && (now.x !== landing.x || now.y !== landing.y))
    get().moveItem(itemId, { x: landing.x - now.x, y: landing.y - now.y })
  return true
}

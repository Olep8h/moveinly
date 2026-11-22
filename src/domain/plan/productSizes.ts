// An item whose size follows its product ("size as the product"). The question the planner
// answers is whether the real thing fits: with the link on, the item on the plan is as wide,
// deep and tall as the shop says the product is, and stays so when the product is edited.
import { MAX_ITEM_SIZE, MIN_ITEM_SIZE, withFittingCut } from './itemSize'
import type { Item, PlanDocument, Product } from './schema'

export type ItemSide = 'width' | 'depth' | 'height'
const SIDES: ReadonlyArray<ItemSide> = ['width', 'depth', 'height']

/**
 * The sides the product of an item states, as far as an item can have them: a side smaller or
 * larger than an item may be is left to the item. A height the room is too low for is still
 * the product's height: the plan is there to show that the real thing does not fit.
 * Empty without a product.
 */
export function sidesFromProduct(
  plan: Pick<PlanDocument, 'products'>,
  item: Item,
): Partial<Record<ItemSide, number>> {
  const product = plan.products.find((entry) => entry.id === item.productId)
  if (!product) return {}
  const sides: Partial<Record<ItemSide, number>> = {}
  for (const side of SIDES) {
    const value = product[side]
    if (value !== undefined && value >= MIN_ITEM_SIZE && value <= MAX_ITEM_SIZE)
      sides[side] = value
  }
  return sides
}

/** The sides of an item that its product holds: they cannot be changed on the item itself. */
export function heldSides(
  plan: Pick<PlanDocument, 'products'>,
  item: Item,
): ItemSide[] {
  if (item.sizeFromProduct !== true) return []
  const sides = sidesFromProduct(plan, item)
  return SIDES.filter((side) => sides[side] !== undefined)
}

function withoutLink(item: Item): Item {
  const { sizeFromProduct: _was, ...rest } = item
  return rest
}

/**
 * Brings every item that follows its product to the product's size, and ends the link of an
 * item whose product is gone or states no size any more. A locked item is not resized: it
 * takes the size when it is unlocked. The same plan when nothing changes.
 * Heights may have changed: follow with `settleStacking`.
 */
export function settleProductSizes(plan: PlanDocument): PlanDocument {
  const items = plan.items.map((item) => {
    if (item.sizeFromProduct !== true) return item
    const sides = sidesFromProduct(plan, item)
    if (Object.keys(sides).length === 0) return withoutLink(item)
    if (item.locked === true) return item
    return SIDES.every((side) => (sides[side] ?? item[side]) === item[side])
      ? item
      : withFittingCut(item, { ...item, ...sides })
  })
  return items.some((item, index) => item !== plan.items[index])
    ? { ...plan, items }
    : plan
}

/**
 * Switches "size as the product" for one item. On, the item takes the product's sides; off,
 * it keeps the size it has. Null when it cannot be switched on: no such item, no product, a
 * product that states no size an item can have, or a locked item.
 */
export function withSizeFromProduct(
  plan: PlanDocument,
  itemId: string,
  isOn: boolean,
): PlanDocument | null {
  const item = plan.items.find((entry) => entry.id === itemId)
  if (!item) return null
  if (isOn && Object.keys(sidesFromProduct(plan, item)).length === 0)
    return null
  // A locked item keeps its size: the link would be on with nothing following it.
  if (isOn && item.locked === true) return null
  if ((item.sizeFromProduct === true) === isOn) return plan
  return settleProductSizes({
    ...plan,
    items: plan.items.map((entry) =>
      entry === item
        ? isOn
          ? { ...item, sizeFromProduct: true }
          : withoutLink(item)
        : entry,
    ),
  })
}

/**
 * Swaps the width and depth a product states: shops write the two in either order. Items that
 * follow the product turn with it. Null when there is no such product or it has neither side.
 */
export function withSwappedProductSides(
  plan: PlanDocument,
  productId: string,
): PlanDocument | null {
  const product = plan.products.find((entry) => entry.id === productId)
  if (!product) return null
  const { width, depth, ...rest } = product
  if (width === undefined && depth === undefined) return null
  const swapped: Product = {
    ...rest,
    ...(depth === undefined ? {} : { width: depth }),
    ...(width === undefined ? {} : { depth: width }),
  }
  return settleProductSizes({
    ...plan,
    products: plan.products.map((entry) =>
      entry === product ? swapped : entry,
    ),
  })
}

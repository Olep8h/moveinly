import { formatLength, sidesFromProduct } from '#/domain'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { getLocale } from '#/paraglide/runtime'
import type { Item, Product } from '#/domain'

/** "228 × 95 × 83 cm": width, depth and height the way the panel writes sizes. */
function sizeText(size: Pick<Item, 'width' | 'depth' | 'height'>): string {
  const locale = getLocale()
  const sides = [size.width, size.depth, size.height].map((mm) =>
    formatLength(mm, { unit: 'cm', locale }),
  )
  return `${sides.join(' × ')} cm`
}

/**
 * "Size as the product" for one item: whether it is on and can be switched, what the item's
 * size is and what it would be, and the switch itself.
 */
export function useProductSizeLink(item: Item, product: Product) {
  const ceilingHeight = useEditor((state) => state.plan.ceilingHeight)
  const setItemSizeFromProduct = useEditor(
    (state) => state.setItemSizeFromProduct,
  )
  const swapProductSides = useEditor((state) => state.swapProductSides)
  const isColliding = useEditor((state) => state.collidingItemIds.has(item.id))

  const sides = sidesFromProduct({ products: [product] }, item)
  const isOn = item.sizeFromProduct === true
  const withProduct = { ...item, ...sides }
  return {
    isOn,
    /** The product states a size an item can take. */
    hasSize: Object.keys(sides).length > 0,
    isLocked: item.locked === true,
    /** The item's size now, and what it is (or would be) with the product's sides. */
    sizeNow: sizeText(item),
    sizeWithProduct: sizeText(withProduct),
    wouldChange: sizeText(item) !== sizeText(withProduct),
    /** With the product's size the item is in the way of a wall or of other furniture. */
    doesNotFit: isOn && isColliding,
    /** With the product's height the item is taller than the room. */
    isTooTall: isOn && item.elevation + item.height > ceilingHeight,
    canSwap: product.width !== undefined || product.depth !== undefined,
    toggle: () => setItemSizeFromProduct(item.id, !isOn),
    swap: () => swapProductSides(product.id),
  }
}

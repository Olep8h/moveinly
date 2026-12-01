import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { getLocale } from '#/paraglide/runtime'
import { priceComparison } from './compare'
import { useProductSizeLink } from './useProductSizeLink'
import type { Item, Product } from '#/domain'

/**
 * The rarer actions on an item's product, offered by the ⋯ beside it and by the context menu:
 * compare prices elsewhere, swap the shop's width and depth, unlink.
 */
export function useProductMenu(item: Item, product: Product) {
  const setItemProduct = useEditor((state) => state.setItemProduct)
  const sizeLink = useProductSizeLink(item, product)
  return {
    /** Other shops may sell the same thing for less: a search for it by name, on another site. Null without a usable name. */
    comparison: priceComparison(product, getLocale()),
    /** The item takes the product's size, and the product states a side that can be turned. */
    canSwap: sizeLink.isOn && sizeLink.canSwap && !sizeLink.isLocked,
    swap: sizeLink.swap,
    unlink: () => setItemProduct(item.id, null),
  }
}

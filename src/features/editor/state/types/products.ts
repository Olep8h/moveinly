import type { Product } from '#/domain'

/** What a product is made from: everything a product has but its id. `undefined` clears a field. */
export type ProductInput = { name: string } & {
  [Key in Exclude<keyof Product, 'id' | 'name'>]?: Product[Key] | undefined
}

/** What the product form is open for: a new product (for an item, or on its own) or an existing one. */
export interface ProductEditorTarget {
  /** The item the new product is for. */
  itemId?: string
  /** The product being changed. */
  productId?: string
}

/** Real products: what the things on the plan are going to be, and what they cost. */
export interface ProductsSlice {
  /** Present while the product form is open. */
  productEditor: ProductEditorTarget | null
  openProductEditor: (target: ProductEditorTarget) => void
  closeProductEditor: () => void
  isShoppingListOpen: boolean
  setShoppingListOpen: (isOpen: boolean) => void
  /** Present while "Find in catalogue" is open for an item; it closes when the item goes away. */
  catalogueFinder: { itemId: string } | null
  /**
   * Opens "Find in catalogue" for an item. False (and the notice `no-catalogue-kind`) for a kind
   * the catalogue does not have, false for an item that is not on the plan.
   */
  openCatalogueFinder: (itemId: string) => boolean
  closeCatalogueFinder: () => void
  /**
   * Adds a product, linked to an item when one is given. Returns its id, or null when it is
   * not something the plan can hold (no name, not a web address, a price without a currency).
   */
  addProduct: (input: ProductInput, itemId?: string) => string | null
  /** Changes fields of a product; a field given as `undefined` is cleared. False when the result would not be a sound product. */
  updateProduct: (productId: string, changes: Partial<ProductInput>) => boolean
  setProductBought: (productId: string, bought: boolean) => void
  /** Removes a product; the items that were it stay on the plan. */
  deleteProduct: (productId: string) => void
  /** Says which product an item is (null: none). False for an item or a product that is not there. */
  setItemProduct: (itemId: string, productId: string | null) => boolean
  /**
   * Switches "size as the product" for an item: on, it takes the sides its product states and
   * keeps to them. False when it cannot be switched (no product, no size, the item is locked).
   */
  setItemSizeFromProduct: (itemId: string, isOn: boolean) => boolean
  /** Swaps the width and depth a product states; the items that follow it turn with it. */
  swapProductSides: (productId: string) => boolean
}

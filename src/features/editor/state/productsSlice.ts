import {
  MAX_PRODUCTS,
  catalogueKindsFor,
  createProduct,
  productSchema,
  settleStacking,
  withSizeFromProduct,
  withSwappedProductSides,
} from '#/domain'
import { withProductSizes } from './planEdits'
import type { PlanDocument, Product } from '#/domain'
import type { GetState, ProductInput, ProductsSlice, SetState } from './types'

/** A product as the plan may hold it, or null: names are trimmed, fields given as undefined are left out. */
function soundProduct(product: Record<string, unknown>): Product | null {
  const cleaned = Object.fromEntries(
    Object.entries(product)
      .map(([key, value]) => [
        key,
        typeof value === 'string' ? value.trim() : value,
      ])
      .filter(
        ([key, value]) =>
          value !== undefined && (value !== '' || key === 'name'),
      ),
  )
  const result = productSchema.safeParse(cleaned)
  return result.success ? result.data : null
}

/** Returns a plan with one item's product set or removed; the same plan when nothing changes. */
function withItemProduct(
  plan: PlanDocument,
  itemId: string,
  productId: string | null,
): PlanDocument {
  return {
    ...plan,
    items: plan.items.map((item) => {
      if (item.id !== itemId) return item
      const { productId: _linked, ...rest } = item
      return productId === null ? rest : { ...rest, productId }
    }),
  }
}

/** Real products: what the things on the plan are going to be, and what they cost. */
export function createProductsSlice(
  set: SetState,
  get: GetState,
): ProductsSlice {
  const replaceProduct = (id: string, next: Product) =>
    set((state) => ({
      plan: withProductSizes({
        ...state.plan,
        products: state.plan.products.map((product) =>
          product.id === id ? next : product,
        ),
      }),
    }))

  return {
    productEditor: null,
    openProductEditor: (target) => set({ productEditor: target }),
    closeProductEditor: () => set({ productEditor: null }),
    isShoppingListOpen: false,
    setShoppingListOpen: (isOpen) => set({ isShoppingListOpen: isOpen }),

    catalogueFinder: null,
    openCatalogueFinder: (itemId) => {
      const item = get().plan.items.find((entry) => entry.id === itemId)
      if (!item) return false
      if (catalogueKindsFor(item.kind).length === 0) {
        set({ notice: 'no-catalogue-kind' })
        return false
      }
      // Both panels stand at the right edge: one at a time.
      set({ catalogueFinder: { itemId }, roomBudget: null })
      return true
    },
    closeCatalogueFinder: () => set({ catalogueFinder: null }),

    addProduct: (input: ProductInput, itemId) => {
      const { plan } = get()
      if (plan.products.length >= MAX_PRODUCTS) return null
      if (
        itemId !== undefined &&
        !plan.items.some((item) => item.id === itemId)
      )
        return null
      const product = soundProduct(createProduct(input))
      if (!product) return null
      const withProduct = { ...plan, products: [...plan.products, product] }
      set({
        plan:
          itemId === undefined
            ? withProduct
            : // An item that follows its product's size takes the new one's.
              withProductSizes(
                withItemProduct(withProduct, itemId, product.id),
              ),
      })
      return product.id
    },

    updateProduct: (productId, changes) => {
      const product = get().plan.products.find(
        (entry) => entry.id === productId,
      )
      if (!product) return false
      // The catalogue's palette and materials describe the product at its address: another
      // address is another product, so they go unless the change brings its own.
      const { palette: _palette, materials: _materials, ...untagged } = product
      const base =
        'url' in changes && changes.url !== product.url ? untagged : product
      const next = soundProduct({ ...base, ...changes, id: product.id })
      if (!next) return false
      const { items } = get().plan
      replaceProduct(productId, next)
      // Said, because furniture changed its size without being touched.
      if (get().plan.items !== items) set({ notice: 'product-size-applied' })
      return get().plan.products.includes(next)
    },

    setProductBought: (productId, bought) => {
      const product = get().plan.products.find(
        (entry) => entry.id === productId,
      )
      if (!product || Boolean(product.bought) === bought) return
      const { bought: _was, ...rest } = product
      replaceProduct(productId, bought ? { ...rest, bought: true } : rest)
    },

    deleteProduct: (productId) =>
      set((state) => {
        if (!state.plan.products.some((entry) => entry.id === productId))
          return state
        return {
          plan: withProductSizes({
            ...state.plan,
            products: state.plan.products.filter(
              (entry) => entry.id !== productId,
            ),
            items: state.plan.items.map((item) => {
              if (item.productId !== productId) return item
              const { productId: _gone, ...rest } = item
              return rest
            }),
          }),
        }
      }),

    setItemProduct: (itemId, productId) => {
      const { plan } = get()
      const item = plan.items.find((entry) => entry.id === itemId)
      if (!item) return false
      if (
        productId !== null &&
        !plan.products.some((entry) => entry.id === productId)
      )
        return false
      if ((item.productId ?? null) !== productId)
        set({
          plan: withProductSizes(withItemProduct(plan, itemId, productId)),
        })
      return true
    },

    setItemSizeFromProduct: (itemId, isOn) => {
      const { plan } = get()
      const next = withSizeFromProduct(plan, itemId, isOn)
      if (!next) {
        const item = plan.items.find((entry) => entry.id === itemId)
        if (isOn && item?.locked === true) set({ notice: 'locked' })
        return false
      }
      if (next === plan) return true
      set({ plan: settleStacking(next) })
      // Refused when the item is locked.
      return get().plan !== plan
    },

    swapProductSides: (productId) => {
      const { plan } = get()
      const next = withSwappedProductSides(plan, productId)
      if (!next) return false
      set({ plan: settleStacking(next) })
      return get().plan !== plan
    },
  }
}

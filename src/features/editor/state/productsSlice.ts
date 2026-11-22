import {
  MAX_PRODUCTS,
  createProduct,
  productSchema,
  settleProductSizes,
  settleStacking,
  withSizeFromProduct,
  withSwappedProductSides,
} from '#/domain'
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

/**
 * A plan after its products or their links changed: items that follow a product take its size,
 * links to products that are gone end, and what stands on a resized item follows its height.
 */
function settled(plan: PlanDocument): PlanDocument {
  const sized = settleProductSizes(plan)
  return sized === plan ? plan : settleStacking(sized)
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
      plan: settled({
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
            : withItemProduct(withProduct, itemId, product.id),
      })
      return product.id
    },

    updateProduct: (productId, changes) => {
      const product = get().plan.products.find(
        (entry) => entry.id === productId,
      )
      if (!product) return false
      const next = soundProduct({ ...product, ...changes, id: product.id })
      if (!next) return false
      const { items } = get().plan
      replaceProduct(productId, next)
      // Said, because furniture changed its size without being touched.
      if (get().plan.items !== items) set({ notice: 'product-size-applied' })
      return true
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
          plan: settled({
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
        set({ plan: settled(withItemProduct(plan, itemId, productId)) })
      return true
    },

    setItemSizeFromProduct: (itemId, isOn) => {
      const { plan } = get()
      const next = withSizeFromProduct(plan, itemId, isOn)
      if (!next) return false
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

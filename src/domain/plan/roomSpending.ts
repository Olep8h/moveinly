// What a room already costs (room budget, D1): the products of the items in it, summed per
// currency, never converted. Every item with a priced product counts once, so a product shared
// by two chairs counts twice, as in the shopping list.
import { itemsInRoom } from './roomItems'
import type { PlanDocument, Product } from './schema'

export interface RoomSpending {
  /** One line per currency, sorted by code (as `budgetOf`); every item with a priced product counts once. */
  totals: Array<{
    currency: string
    chosen: number
    bought: number
    toBuy: number
  }>
  /** Items in the room with no product. */
  withoutProduct: string[]
  /** Items whose product has no price or no currency. */
  withoutPrice: string[]
}

export function roomSpending(plan: PlanDocument, roomId: string): RoomSpending {
  const products = new Map<string, Product>(
    plan.products.map((entry) => [entry.id, entry]),
  )
  const sums = new Map<string, { chosen: number; bought: number }>()
  const withoutProduct: string[] = []
  const withoutPrice: string[] = []
  for (const item of itemsInRoom(plan, roomId)) {
    const product =
      item.productId === undefined ? undefined : products.get(item.productId)
    if (!product) {
      withoutProduct.push(item.id)
      continue
    }
    const { price, currency } = product
    if (price === undefined || currency === undefined) {
      withoutPrice.push(item.id)
      continue
    }
    const sum = sums.get(currency) ?? { chosen: 0, bought: 0 }
    sums.set(currency, {
      chosen: sum.chosen + price,
      bought: sum.bought + (product.bought === true ? price : 0),
    })
  }
  return {
    totals: [...sums.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([currency, sum]) => ({
        currency,
        ...sum,
        toBuy: sum.chosen - sum.bought,
      })),
    withoutProduct,
    withoutPrice,
  }
}

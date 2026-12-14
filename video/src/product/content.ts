// The neutral product and the living room's shopping list (no real shop, no real product).
import type { MessageKey } from '../text/messages'

export const PRODUCT = {
  /** Width, depth, height in centimetres, as the shop gives them. */
  size: [220, 95, 82],
  price: 18_990,
} as const

/** The living room's chosen products and their prices in crowns: 48 900 Kč in all. */
export const LIVING_LIST: ReadonlyArray<{ name: MessageKey; price: number }> = [
  { name: 'budget_item_sofa', price: PRODUCT.price },
  { name: 'budget_item_table', price: 9_990 },
  { name: 'budget_item_chairs', price: 7_960 },
  { name: 'budget_item_tv', price: 6_990 },
  { name: 'budget_item_coffee', price: 4_970 },
]

export const LIVING_BUDGET = 60_000

export function listTotal(): number {
  return LIVING_LIST.reduce((total, entry) => total + entry.price, 0)
}

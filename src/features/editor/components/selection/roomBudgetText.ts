// The words of a room card's budget block (room budget, D1, O8): the budget, then what the room's
// furniture already costs, per currency (never converted), and what is still missing.
import { formatPrice } from '#/features/products/price'
import { m } from '#/paraglide/messages'
import type { RoomBudget, RoomPlace, RoomSpending } from '#/domain'
import type { Locale } from '#/paraglide/runtime'

export interface RoomBudgetLines {
  /** "Budget 30 000 Kč"; null while the room has no budget (the card then offers "Set a budget"). */
  budget: string | null
  /** One line per currency: chosen, bought, to buy. */
  sums: string[]
  /** "Without a product: 3", "Without a price: 1". */
  notes: string[]
  /** Stand-ins that can take a product from the catalogue. */
  placeCount: number
}

export function roomBudgetLines(
  budget: RoomBudget | undefined,
  spending: RoomSpending,
  places: ReadonlyArray<RoomPlace>,
  locale: Locale,
): RoomBudgetLines {
  const placeCount = places.filter((place) => place.role === 'place').length
  if (budget === undefined)
    return { budget: null, sums: [], notes: [], placeCount }
  const price = (minor: number, currency: string) =>
    formatPrice(minor, currency, locale)
  const notes: string[] = []
  if (spending.withoutProduct.length > 0)
    notes.push(
      m.editor_room_budget_without_product(
        { count: spending.withoutProduct.length },
        { locale },
      ),
    )
  if (spending.withoutPrice.length > 0)
    notes.push(
      m.editor_room_budget_without_price(
        { count: spending.withoutPrice.length },
        { locale },
      ),
    )
  return {
    budget: m.editor_room_budget_amount(
      { amount: price(budget.amount, budget.currency) },
      { locale },
    ),
    sums: spending.totals.map((total) =>
      m.editor_room_budget_sums(
        {
          chosen: price(total.chosen, total.currency),
          bought: price(total.bought, total.currency),
          toBuy: price(total.toBuy, total.currency),
        },
        { locale },
      ),
    ),
    notes,
    placeCount,
  }
}

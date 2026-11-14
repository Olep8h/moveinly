// Real products of real shops, kept with the plan: what a piece of furniture on the plan is going
// to be, where it is sold and for how much. The shopping list and the budget are worked out
// from them, never stored.
import { createId } from './factory'
import { MAX_PRICE } from './schema'
import type { PlanDocument, Product } from './schema'

/** A product with an id of its own. */
export function createProduct(
  input: Partial<Omit<Product, 'id'>> & { name: string },
): Product {
  return { ...input, id: createId() }
}

/** How many digits follow the decimal point in a currency: 2 for most, 0 for the yen. */
export function currencyExponent(currency: string): number {
  try {
    return (
      new Intl.NumberFormat('en', {
        style: 'currency',
        currency,
      }).resolvedOptions().maximumFractionDigits ?? 2
    )
  } catch {
    return 2
  }
}

/**
 * Reads a price as a person or a shop writes it ("12 999,90 Kč", "1,299.90") into the
 * smallest unit of the currency (haléře, cents). Null when there is no price in the text.
 */
export function parsePrice(
  input: string | number,
  currency: string,
): number | null {
  const exponent = currencyExponent(currency)
  let value: number
  if (typeof input === 'number') value = input
  else {
    const digits = input.replace(/[^\d.,-]/g, '')
    if (!/\d/.test(digits) || digits.includes('-')) return null
    const lastSeparator = Math.max(
      digits.lastIndexOf(','),
      digits.lastIndexOf('.'),
    )
    const decimals =
      lastSeparator === -1 ? 0 : digits.length - lastSeparator - 1
    const separators = digits.replace(/\d/g, '')
    // The last separator is a decimal point when it is followed by one or two digits, or when
    // the other kind of separator stands before it ("1.299,905" is not written by anyone).
    // Three digits after a lone separator are thousands: "1.299", "1,299".
    const isDecimal =
      exponent > 0 &&
      lastSeparator !== -1 &&
      (decimals === 1 ||
        decimals === 2 ||
        (decimals !== 3 && new Set(separators).size === 2))
    const whole = (isDecimal ? digits.slice(0, lastSeparator) : digits).replace(
      /[.,]/g,
      '',
    )
    const fraction = isDecimal ? digits.slice(lastSeparator + 1) : ''
    value = Number(`${whole || '0'}.${fraction || '0'}`)
  }
  if (!Number.isFinite(value) || value < 0) return null
  const minor = Math.round(value * 10 ** exponent)
  return Number.isSafeInteger(minor) && minor <= MAX_PRICE ? minor : null
}

export interface ShoppingLine {
  product: Product
  /** The items on the plan that are this product. */
  itemIds: string[]
  /** One for every item it is linked to; one when it is linked to none (it is still to be bought). */
  quantity: number
  /** Price times quantity, in the smallest unit of the product's currency; null without a price. */
  total: number | null
}

/** What is to be bought, in the order the products were added. */
export function shoppingList(plan: PlanDocument): ShoppingLine[] {
  const itemIds = new Map<string, string[]>()
  for (const item of plan.items) {
    if (item.productId === undefined) continue
    itemIds.set(item.productId, [
      ...(itemIds.get(item.productId) ?? []),
      item.id,
    ])
  }
  return plan.products.map((product) => {
    const linked = itemIds.get(product.id) ?? []
    const quantity = Math.max(1, linked.length)
    return {
      product,
      itemIds: linked,
      quantity,
      total: product.price === undefined ? null : product.price * quantity,
    }
  })
}

export interface Budget {
  /** One sum per currency (sums of different money are not added up), by currency code. */
  totals: Array<{ currency: string; total: number; bought: number }>
  /** How many products have no price yet: the budget does not count them. */
  withoutPrice: number
}

export function budgetOf(plan: PlanDocument): Budget {
  const totals = new Map<string, { total: number; bought: number }>()
  let withoutPrice = 0
  for (const line of shoppingList(plan)) {
    const { currency, bought } = line.product
    if (line.total === null || currency === undefined) {
      withoutPrice += 1
      continue
    }
    const sum = totals.get(currency) ?? { total: 0, bought: 0 }
    totals.set(currency, {
      total: sum.total + line.total,
      bought: sum.bought + (bought ? line.total : 0),
    })
  }
  return {
    totals: [...totals.entries()]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([currency, sum]) => ({ currency, ...sum })),
    withoutPrice,
  }
}

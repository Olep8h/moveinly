import { m } from '#/paraglide/messages'
import { currencyExponent } from '#/domain'
import { formatPrice } from './price'
import type { Budget, ShoppingLine } from '#/domain'
import type { Locale } from '#/paraglide/runtime'

export interface ShoppingButtonText {
  /** Beside the icon: a sum (with "+N" for other currencies), "Products: 3", or '' with no products. */
  visible: string
  /** For a narrow header: the leading sum rounded ("126 tis. Kč"), without "+N"; else as `visible`. */
  short: string
  /** The accessible name: "Shopping list" plus `visible` (WCAG 2.5.3). */
  name: string
  /** "Open the shopping list (Shift+B)", then every sum and the products without a price. */
  title: string
}

/**
 * What the header's shopping button says. The sum is the total of every product, bought ones
 * included (the list's "Total"). Sums of different money are not added up: the button shows the
 * currency most priced products use (on a tie, the first by code) and "+N" for the others; its
 * title lists them all.
 */
export function shoppingButtonText(
  lines: ReadonlyArray<ShoppingLine>,
  budget: Budget,
  locale: Locale,
): ShoppingButtonText {
  const title = `${m.shopping_open({}, { locale })} (Shift+B)`
  if (lines.length === 0)
    return {
      visible: '',
      short: '',
      name: m.shopping_title({}, { locale }),
      title,
    }

  const pricedLines = new Map<string, number>()
  for (const line of lines) {
    const currency = line.product.currency
    if (line.total === null || currency === undefined) continue
    pricedLines.set(currency, (pricedLines.get(currency) ?? 0) + 1)
  }
  // `budget.totals` is ordered by code, so a stable sort keeps that order on a tie.
  const totals = [...budget.totals].sort(
    (a, b) =>
      (pricedLines.get(b.currency) ?? 0) - (pricedLines.get(a.currency) ?? 0),
  )
  const sums = totals.map(({ currency, total }) =>
    formatPrice(total, currency, locale),
  )
  const count = m.shopping_count({ count: lines.length }, { locale })
  const visible =
    sums.length === 0
      ? count
      : sums.length === 1
        ? sums[0]
        : `${sums[0]} +${sums.length - 1}`
  const details = [count, ...sums]
  if (budget.withoutPrice > 0)
    details.push(
      m.shopping_without_price({ count: budget.withoutPrice }, { locale }),
    )
  const leading = totals.at(0)
  return {
    visible,
    short:
      leading === undefined
        ? count
        : shortPrice(leading.total, leading.currency, locale),
    name: `${m.shopping_title({}, { locale })} ${visible}`,
    title: `${title}. ${details.join(' · ')}`,
  }
}

/** A sum in a few characters: "126 tis. Kč", "CZK 61K". */
function shortPrice(minor: number, currency: string, locale: string): string {
  const value = minor / 10 ** currencyExponent(currency)
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      notation: 'compact',
    }).format(value)
  } catch {
    return formatPrice(minor, currency, locale)
  }
}

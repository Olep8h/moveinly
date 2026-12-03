// The panel's words that are more than one message: a place with its size, a price change with
// its sign, the places to leave out as a list, why "Apply all" was refused.
import { MAX_PRODUCTS, currencyExponent } from '#/domain'
import type { RoomSetRefusal } from '#/features/editor/state/types'
import { formatPrice } from '#/features/products/price'
import { m } from '#/paraglide/messages'
import type { Locale } from '#/paraglide/runtime'

/** "Sofa · place 220 × 95 cm": the stand-in's own footprint. */
export function placeText(
  name: string,
  width: number,
  depth: number,
  locale: Locale,
): string {
  const size = `${Math.round(width / 10)} × ${Math.round(depth / 10)} cm`
  return m.room_budget_place({ name, size }, { locale })
}

/** "+CZK 3,500" or "−CZK 1,000" against the place's current pick. */
export function priceChange(
  delta: number,
  currency: string,
  locale: Locale,
): string {
  const amount = formatPrice(Math.abs(delta), currency, locale)
  return delta > 0 ? `+${amount}` : delta < 0 ? `−${amount}` : amount
}

/** "Leave out Floor lamp and Rug". */
export function leaveOutText(names: string[], locale: Locale): string {
  const list = new Intl.ListFormat(locale, { type: 'conjunction' }).format(
    names,
  )
  return m.room_budget_leave_out({ names: list }, { locale })
}

/** Why a row of a refused "Apply all" was not applied. */
export function refusalText(reason: RoomSetRefusal, locale: Locale): string {
  switch (reason) {
    case 'locked':
      return m.room_budget_refused_locked({}, { locale })
    case 'gone':
      return m.room_budget_refused_gone({}, { locale })
    case 'products-full':
      return m.room_budget_refused_products_full(
        { max: MAX_PRODUCTS },
        { locale },
      )
    case 'invalid':
      return m.room_budget_refused_invalid({}, { locale })
  }
}

/** The budget as a plain number in the field ("30,000", "30 000"); empty without one. */
export function budgetInputText(
  minor: number | null,
  currency: string,
  locale: Locale,
): string {
  if (minor === null) return ''
  const exponent = currencyExponent(currency)
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: exponent,
  }).format(minor / 10 ** exponent)
}

/** The slider's ends: 10 000 Kč or 400 EUR; it starts at 100 000 Kč or 4 000 EUR. */
const RANGE_STEP: Record<'CZK' | 'EUR', number> = {
  CZK: 1_000_000,
  EUR: 40_000,
}

/** The slider's top: twice the budget or the cheapest set, in whole steps, never under ten steps. */
export function rangeTop(
  budget: number | null,
  minimum: number | null,
  currency: 'CZK' | 'EUR',
): number {
  const step = RANGE_STEP[currency]
  const wanted = 2 * Math.max(budget ?? 0, minimum ?? 0)
  return Math.max(10 * step, Math.ceil(wanted / step) * step)
}

/** The currency as prices are written in this language (`formatPrice`): "CZK" in English, "Kč" in Czech. */
export function currencyMark(currency: string, locale: Locale): string {
  return (
    new Intl.NumberFormat(locale, { style: 'currency', currency })
      .formatToParts(0)
      .find((part) => part.type === 'currency')?.value ?? currency
  )
}

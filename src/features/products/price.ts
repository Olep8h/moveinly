import { currencyExponent } from '#/domain'

/** The currencies offered in the form; another one comes in with a product read from a shop's page. */
export const CURRENCIES = ['CZK', 'EUR', 'USD', 'GBP', 'PLN'] as const

/** The currency a new product starts with, by the language of the interface. */
export const defaultCurrency = (locale: string): string =>
  locale === 'cs' ? 'CZK' : 'EUR'

/** A price as it is shown: "12 999,90 Kč". `minor` is in the smallest unit of the currency. */
export function formatPrice(
  minor: number,
  currency: string,
  locale: string,
): string {
  const exponent = currencyExponent(currency)
  const value = minor / 10 ** exponent
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      // Whole amounts are shown without ",00": most furniture prices are whole.
      minimumFractionDigits: Number.isInteger(value) ? 0 : exponent,
      maximumFractionDigits: exponent,
    }).format(value)
  } catch {
    return `${value} ${currency}`
  }
}

/** A price as it is typed into the form: a plain number, "12999.9". */
export function priceText(minor: number, currency: string): string {
  return String(minor / 10 ** currencyExponent(currency))
}

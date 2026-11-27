// Small readings shared by the feed formats: amounts of money, sizes, lists of words.
import { millimetres } from '#/server/products/sizes'
import type { Currency, FeedEntry } from './types'

/** "1299.00", "1 299,00", "12.5" in the smallest unit (haléře, cents); null when it is not an amount. */
export function minorUnits(text: string): number | null {
  // "1 299,-" is how Czech shops write a whole amount.
  const cleaned = text.replace(/\s/g, '').replace(/[.,]-$/, '')
  // "79.000": some shops write three decimals; the third is always a zero.
  const match = /^(\d{1,9})(?:[.,](\d{1,2})0?)?$/.exec(cleaned)
  if (!match) return null
  const [, whole, fraction = ''] = match
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
}

export const isCurrency = (code: string): code is Currency =>
  code === 'CZK' || code === 'EUR'

/** The first non-empty text of a field. */
export function first(entry: FeedEntry, ...names: string[]): string | null {
  for (const name of names) {
    const value = entry.fields[name]?.find((text) => text !== '')
    if (value !== undefined) return value
  }
  return null
}

/** A size such as "55 cm" or "157.8 cm" in whole millimetres; undefined when unclear. */
export function sizeOf(text: string | null): number | undefined {
  if (text === null) return undefined
  const value = millimetres(text)
  return value === undefined ? undefined : Math.round(value)
}

export const httpsOnly = (url: string | null): string | null =>
  url !== null && /^https:\/\//i.test(url) ? url : null

export const httpOrHttps = (url: string | null): string | null =>
  url !== null && /^https?:\/\//i.test(url) ? url : null

export function words(text: string | null, separator: RegExp): string[] {
  return (text ?? '')
    .split(separator)
    .map((part) => part.trim())
    .filter((part) => part !== '')
}

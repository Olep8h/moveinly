// Numbers as people of each language write them: prices in crowns, lengths and areas in metres.
import { formatArea } from '#/domain'
import type { Locale } from './messages'

/**
 * A price in whole crowns: "48 900 Kč" in Czech (a no-break space between thousands), "CZK 48,900"
 * in English. The flat and its shops are Czech, so the English video keeps crowns too.
 */
export function formatCrowns(crowns: number, locale: Locale): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'CZK',
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(crowns)
}

/** A length in metres with two decimals: "8,45 m" in Czech, "8.45 m" in English. */
export function formatMetres(mm: number, locale: Locale): string {
  return `${new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(mm / 1000)} m`
}

/** An area from square millimetres: "27,28 m²". */
export function formatSquareMetres(mm2: number, locale: Locale): string {
  return formatArea(mm2, locale)
}

/** A count on its way to `target`, in whole steps, never past it. */
export function countedTo(target: number, progress: number, step = 1): number {
  const clamped = Math.min(1, Math.max(0, progress))
  // Nearest step, so a spring that is a hair short of its end already shows the whole sum.
  return Math.min(target, Math.round((target * clamped) / step) * step)
}

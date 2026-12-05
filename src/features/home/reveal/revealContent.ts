import { formatArea } from '#/domain'
import { formatPrice } from '#/features/products/price'

/** The flat on the home page (H1): its outer size and its rooms' areas, in mm and mm². */
const FLAT = { width: 9000, depth: 6000 }
const AREAS = [19_400_000, 12_700_000, 7_300_000, 9_100_000, 5_500_000]

/** A sofa's price and the living room's budget, in minor units, by the page's market. */
const MONEY = {
  cs: {
    currency: 'CZK',
    price: 1_899_000,
    spent: 4_620_000,
    budget: 6_000_000,
    step: 10_000,
  },
  en: {
    currency: 'EUR',
    price: 74_900,
    spent: 185_000,
    budget: 240_000,
    step: 1_000,
  },
} as const

/** A number on its way to `target`: never past it. */
export function countedValue(target: number, progress: number): number {
  return target * Math.min(1, Math.max(0, progress))
}

/** What the plan on the home page says, in the page's language. */
export function revealContent(locale: string) {
  const money = locale === 'cs' ? MONEY.cs : MONEY.en
  const metres = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  const length = (mm: number) => `${metres.format(mm / 1000)} m`
  const price = (minor: number) => formatPrice(minor, money.currency, locale)
  return {
    width: length(FLAT.width),
    depth: length(FLAT.depth),
    /** A size while it counts up. */
    widthAt: (progress: number) => length(countedValue(FLAT.width, progress)),
    depthAt: (progress: number) => length(countedValue(FLAT.depth, progress)),
    areas: AREAS.map((area) => formatArea(area, locale)),
    price: price(money.price),
    budget: price(money.budget),
    /** The money spent while it counts up: whole steps (100 Kč, 10 €), never past the sum. */
    spent: (progress: number) =>
      price(
        Math.floor(countedValue(money.spent, progress) / money.step) *
          money.step,
      ),
    /** How far the budget's bar is filled. */
    filled: money.spent / money.budget,
  }
}

export type RevealContent = ReturnType<typeof revealContent>

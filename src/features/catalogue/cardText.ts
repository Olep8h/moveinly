// The words of a catalogue card: its size, price and what else to know about it.
import { formatPrice } from '#/features/products/price'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { cardSides } from './cardSides'
import { shopName } from './shopNames'
import type { CatalogueCardView } from './remote'

const cm = (mm: number | null) =>
  mm === null ? '—' : String(Math.round(mm / 10))

/** "218 × 92 × 84 cm"; a side the shop does not state (or states as 0) is a dash, and none at all "Size not stated". */
export function sizeText(
  card: Pick<CatalogueCardView, 'width' | 'depth' | 'height'>,
): string {
  const { width, depth, height } = cardSides(card)
  if (width === null && depth === null && height === null)
    return m.catalogue_size_not_stated()
  return `${cm(width)} × ${cm(depth)} × ${cm(height)} cm`
}

export const priceOf = (minor: number, card: CatalogueCardView): string =>
  formatPrice(minor, card.currency, getLocale())

/** "Bonami · 218 × 92 × 84 cm · Variants: 3 · Not in stock". */
export function detailsText(card: CatalogueCardView): string {
  return [
    shopName(card.shop),
    sizeText(card),
    ...(card.variantCount > 1
      ? [m.catalogue_variants({ count: card.variantCount })]
      : []),
    ...(card.available ? [] : [m.catalogue_not_in_stock()]),
  ].join(' · ')
}

/** True when the shop's link goes through its partner program (it is then marked so). */
export const isPartnerLink = (card: CatalogueCardView): boolean =>
  card.affiliateUrl !== card.url

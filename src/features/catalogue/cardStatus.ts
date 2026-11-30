// What a catalogue card says about the stand-in's place: its fit status (C3), how much room it
// leaves or how far it is over, on which side, and the room bar. Worked out in the browser.
import { fitAmount, fitForPlace, placeLimits } from '#/domain'
import type {
  FitStatus,
  PlaceFit,
  PlaceLimits,
  PlanDocument,
  ProductSide,
} from '#/domain'
import { m } from '#/paraglide/messages'
import { cardSides } from './cardSides'
import type { CatalogueCardView } from './remote'

/** The bar runs to 10 % past the place's limit, so an overrun shows past the mark. */
const BAR_REACH = 1.1

export interface CardStatus {
  status: FitStatus
  /** Snug only because the stand-in is a corner or U shape: check which side the corner is on. */
  corner: boolean
  /** The room left (fits, snug) or the overrun (no), in mm; null when it is not known. */
  amountMm: number | null
  /** The side of `amountMm`; for `unknown`, the side the shop does not state (null for several). */
  side: ProductSide | null
  /** The product's width against the place's: `limitAt` marks the limit. Both 0 to 1. */
  bar: { fill: number; limitAt: number } | null
}

type CardSize = Pick<CatalogueCardView, 'width' | 'depth' | 'height'>

/**
 * The card's status in the stand-in's place. `limits` are the place's (`placeLimits`), worked out
 * once per panel; left out, they are worked out here. `fit` is the card's `fitForPlace`, when it
 * is known already. An unknown stand-in gives `unknown`.
 */
export function cardStatusOf(
  plan: PlanDocument,
  itemId: string,
  card: CardSize,
  limits: PlaceLimits | null = placeLimits(plan, itemId),
  fit: PlaceFit | null = fitForPlace(plan, itemId, cardSides(card)),
): CardStatus {
  const size = cardSides(card)
  const bar =
    size.width !== null && limits?.maxWidth
      ? {
          fill: Math.min(1, size.width / (limits.maxWidth * BAR_REACH)),
          limitAt: 1 / BAR_REACH,
        }
      : null
  if (!fit)
    return { status: 'unknown', corner: false, amountMm: null, side: null, bar }
  if (fit.status === 'unknown') {
    const side = fit.missing.length === 1 ? fit.missing[0] : null
    return { status: 'unknown', corner: false, amountMm: null, side, bar }
  }
  const amount = fitAmount(plan, itemId, size)
  if (fit.status === 'no') {
    // The place may refuse what its free space allows (a door's swing, the corner rule): then
    // there is no amount to give.
    const over = amount && 'over' in amount ? amount : null
    return {
      status: 'no',
      corner: false,
      amountMm: over?.over ?? null,
      side: over?.side ?? (fit.reason === 'too-tall' ? 'height' : null),
      bar,
    }
  }
  const spare = amount && 'spare' in amount ? amount : null
  return {
    status: fit.status,
    corner: fit.status === 'snug' && fit.corner === true,
    amountMm: spare?.spare ?? null,
    side: spare?.side ?? null,
    bar,
  }
}

export type StatusMessageKey =
  | `catalogue_status_fits_${ProductSide}`
  | 'catalogue_status_fits_plain'
  | `catalogue_status_snug_${ProductSide}`
  | `catalogue_status_snug_under_cm_${ProductSide}`
  | 'catalogue_status_snug_plain'
  | 'catalogue_status_snug_corner'
  | `catalogue_status_unknown_${ProductSide | 'size'}`
  | `catalogue_status_no_${ProductSide}`
  | 'catalogue_status_no_plain'

export interface StatusMessage {
  key: StatusMessageKey
  params: { cm?: number }
}

/**
 * Which sentence says the status, and its numbers: the room left rounded down to whole
 * centimetres, the overrun rounded up (never more room than there is). An amount always names
 * its side ("22 cm to spare in width"): the room bar shows the width, the amount may be another side.
 */
export function statusMessage(status: CardStatus): StatusMessage {
  const { amountMm, side } = status
  switch (status.status) {
    case 'fits':
      return amountMm === null || side === null
        ? { key: 'catalogue_status_fits_plain', params: {} }
        : {
            key: `catalogue_status_fits_${side}`,
            params: { cm: Math.floor(amountMm / 10) },
          }
    case 'snug':
      if (status.corner)
        return { key: 'catalogue_status_snug_corner', params: {} }
      if (amountMm === null || side === null)
        return { key: 'catalogue_status_snug_plain', params: {} }
      return amountMm < 10
        ? { key: `catalogue_status_snug_under_cm_${side}`, params: {} }
        : {
            key: `catalogue_status_snug_${side}`,
            params: { cm: Math.floor(amountMm / 10) },
          }
    case 'unknown':
      return { key: `catalogue_status_unknown_${side ?? 'size'}`, params: {} }
    case 'no':
      return amountMm === null || side === null
        ? { key: 'catalogue_status_no_plain', params: {} }
        : {
            key: `catalogue_status_no_${side}`,
            params: { cm: Math.ceil(amountMm / 10) },
          }
  }
}

/** The status as a sentence in the current language. */
export function statusText(status: CardStatus): string {
  const { key, params } = statusMessage(status)
  return m[key]({ cm: params.cm ?? 0 })
}

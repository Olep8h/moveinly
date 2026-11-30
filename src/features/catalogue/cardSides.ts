// A card's sides as everything else reads them: a whole positive number of millimetres, or null
// for a side the shop does not state. A feed may say 0 (or less) where it means "not known".
import type { CatalogueCardView } from './remote'

export type CardSides = Pick<CatalogueCardView, 'width' | 'depth' | 'height'>

const sideOf = (value: number | null | undefined): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.max(1, Math.round(value))
    : null

/** The card's sides, a side of 0 or less (or not a number) as not stated. */
export function cardSides(card: CardSides): CardSides {
  return {
    width: sideOf(card.width),
    depth: sideOf(card.depth),
    height: sideOf(card.height),
  }
}

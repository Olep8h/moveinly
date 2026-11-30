// A catalogue card as the plan keeps it: a product (schema v5) and the box its ghost is drawn with.
import type { ProductBox } from '#/domain'
import type { ProductInput } from '#/features/editor/state/types'
import { shopName } from './shopNames'
import type { CatalogueCardView } from './remote'

/** The longest name a product of the plan may have. */
const MAX_NAME = 200

/** A side as the plan holds it: a whole positive number of millimetres, or nothing. */
const sideOf = (value: number | null): number | undefined =>
  value !== null && value > 0 ? Math.round(value) : undefined

/**
 * The product the plan gets when a card is chosen: the shop's own address (the partner link is
 * built whenever a link is shown, never stored), the shop's name, the price, the photo, the sizes.
 * What the plan cannot hold is left out (a side not stated or 0, a photo not on https).
 */
export function productInputOf(
  card: Pick<
    CatalogueCardView,
    | 'name'
    | 'url'
    | 'shop'
    | 'price'
    | 'currency'
    | 'imageUrl'
    | 'width'
    | 'depth'
    | 'height'
  >,
): ProductInput {
  const width = sideOf(card.width)
  const depth = sideOf(card.depth)
  const height = sideOf(card.height)
  return {
    name: card.name.trim().slice(0, MAX_NAME),
    url: card.url,
    store: shopName(card.shop),
    price: card.price,
    currency: card.currency,
    ...(card.imageUrl?.startsWith('https:') ? { imageUrl: card.imageUrl } : {}),
    ...(width === undefined ? {} : { width }),
    ...(depth === undefined ? {} : { depth }),
    ...(height === undefined ? {} : { height }),
  }
}

/** The box the card's ghost is drawn with: the stand-in's own side for one the shop does not state. */
export function ghostSizeOf(
  card: Pick<CatalogueCardView, 'width' | 'depth' | 'height'>,
  standIn: { width: number; depth: number; height: number },
): Required<ProductBox> {
  return {
    width: sideOf(card.width) ?? standIn.width,
    depth: sideOf(card.depth) ?? standIn.depth,
    height: sideOf(card.height) ?? standIn.height,
  }
}

// A catalogue card as the plan keeps it: a product (schema v5) and the box its ghost is drawn with.
import type { ProductBox } from '#/domain'
import type { ProductInput } from '#/features/editor/state/types'
import { cardSides } from './cardSides'
import { shopName } from './shopNames'
import type { CatalogueCardView } from './remote'

/** The longest name a product of the plan may have. */
const MAX_NAME = 200

/**
 * The product the plan gets when a card is chosen: the shop's own address (the partner link is
 * built whenever a link is shown, never stored), the shop's name, the price, the photo, the sizes,
 * the palette and materials.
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
    | 'palette'
    | 'materials'
  >,
): ProductInput {
  const { width, depth, height } = cardSides(card)
  return {
    name: card.name.trim().slice(0, MAX_NAME),
    url: card.url,
    store: shopName(card.shop),
    price: card.price,
    currency: card.currency,
    ...(card.imageUrl?.startsWith('https:') ? { imageUrl: card.imageUrl } : {}),
    ...(width === null ? {} : { width }),
    ...(depth === null ? {} : { depth }),
    ...(height === null ? {} : { height }),
    // What it looks like, for the 3D view (schema v7); a material named twice is named once.
    ...(card.palette === null ? {} : { palette: card.palette }),
    ...(card.materials.length === 0
      ? {}
      : { materials: [...new Set(card.materials)] }),
  }
}

/** The box the card's ghost is drawn with: the stand-in's own side for one the shop does not state. */
export function ghostSizeOf(
  card: Pick<CatalogueCardView, 'width' | 'depth' | 'height'>,
  standIn: { width: number; depth: number; height: number },
): Required<ProductBox> {
  const sides = cardSides(card)
  return {
    width: sides.width ?? standIn.width,
    depth: sides.depth ?? standIn.depth,
    height: sides.height ?? standIn.height,
  }
}

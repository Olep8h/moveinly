// One feed product as the catalogue row the import writes: its kind, sizes within the kind's
// bounds, tags, the details the product view shows, and the kind's facts (seats, mattress width).
// Pure, so the import, its tests and the size estimate read a feed the same way.
import { productFromGoogle } from './googleFeed'
import { productFromHeureka } from './heurekaFeed'
import { mattressWidthOf, seatsOf } from './kindFacts'
import { bedKindBySize, kindOf } from './kinds'
import { pictureKey } from './pictureKey'
import { galleryOf, paramsOf, plainDescription } from './productDetails'
import { mergeSizes } from './productSizes'
import { materialsOf, paletteOf } from './productTags'
import { withinBounds } from './sizeBounds'
import type { Shop } from './shops'
import type { CatalogueRow, PageSizes } from './store'
import type { FeedEntry, FeedProduct } from './types'

const MAX_NAME = 200

/** A feed entry as a product, by the shop's format; null when it cannot be read as one. */
export function feedProductOf(
  shop: Shop,
  entry: FeedEntry,
  now: Date,
): FeedProduct | null {
  return shop.format === 'google'
    ? productFromGoogle(entry, now)
    : productFromHeureka(entry, shop.currency, now, {
        bareUnit: shop.bareUnit,
      })
}

/** The palette and materials a product gets from its feed's words. */
function tagsOf(
  product: FeedProduct,
  kind: string,
): Pick<CatalogueRow, 'palette' | 'tagMaterials' | 'tagSource'> {
  const palette = paletteOf(product.colour)
  const tagMaterials = materialsOf(product.materials, product.colour, kind)
  return {
    palette,
    tagMaterials,
    tagSource: palette !== null || tagMaterials.length > 0 ? 'rules' : null,
  }
}

/**
 * The row of a product, and whether a side was out of its kind's bounds; null when the
 * product's kind is not one the catalogue has.
 */
export function catalogueRowOf(
  shop: Shop,
  product: FeedProduct,
  page: PageSizes | null,
): { row: CatalogueRow; outOfBounds: boolean } | null {
  const named = kindOf(shop.id, product.category, product.name)
  if (named === null) return null
  // A side out of the kind's sane bounds is taken as not stated (owner, 2026-11-30).
  const bounded = withinBounds(named, mergeSizes(named, product, page))
  const sizes = bounded.sizes
  // A bed whose name does not say who it is for: its width does (review of 2026-11-30).
  const kind = bedKindBySize(named, product.name, sizes)
  const seats = seatsOf(kind, product.params, sizes)
  return {
    outOfBounds: bounded.outOfBounds,
    row: {
      id: `${shop.id}:${product.shopProductId}`,
      shop: shop.id,
      market: shop.market,
      groupId:
        product.groupId === null ? null : `${shop.id}:${product.groupId}`,
      name: product.name.slice(0, MAX_NAME),
      url: product.url,
      imageUrl: product.imageUrl,
      pictureKey:
        product.imageUrl === null ? null : pictureKey(product.imageUrl),
      price: product.price,
      oldPrice: product.oldPrice,
      currency: product.currency,
      available: product.orderable,
      deliveryDays: product.deliveryDays,
      kind,
      shopCategory: product.category,
      width: sizes.width,
      depth: sizes.depth,
      height: sizes.height,
      sizeSources: sizes.sources,
      colour: product.colour,
      materials: product.materials,
      ...tagsOf(product, kind),
      images: galleryOf(product.imageUrl, product.images),
      description: plainDescription(product.description),
      params: paramsOf(product.params),
      seats: seats?.seats ?? null,
      seatsSource: seats?.source ?? null,
      mattressWidth: mattressWidthOf(kind, product.name, sizes.width),
    },
  }
}

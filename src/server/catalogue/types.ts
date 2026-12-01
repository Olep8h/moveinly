// The shapes the catalogue import passes between its steps. See
// docs/superpowers/specs/2026-11-27-catalogue-data-design.md.

export type ShopId =
  | 'bonami-cz'
  | 'bonami-sk'
  | 'nejlevnejsinabytek-cz'
  | 'kondela-cz'
  | 'kondela-sk'
  | 'tvojregal-sk'
export type Market = 'cz' | 'sk'
export type Currency = 'CZK' | 'EUR'

/** One entry of a feed: each child element's texts by its tag name, and Heureka's PARAM pairs. */
export interface FeedEntry {
  fields: Record<string, string[] | undefined>
  params: Array<{ name: string; value: string }>
}

/** A product as any feed gives it, before the kind and size rules. Prices in the smallest unit. */
export interface FeedProduct {
  shopProductId: string
  groupId: string | null
  name: string
  url: string
  imageUrl: string | null
  price: number
  /** The shop's price before a sale that holds now (a "was" price), higher than `price`; null otherwise. */
  oldPrice: number | null
  currency: Currency
  orderable: boolean
  deliveryDays: number | null
  category: string
  description: string
  colour: string | null
  materials: string[]
  /** Only what the feed's own size fields say, in mm. `length` is Google's `product_length`. */
  fields: { width?: number; depth?: number; height?: number; length?: number }
  /** The extra images as the feed gives them (not checked, not capped): see `galleryOf`. */
  images: string[]
  /** Heureka's PARAM pairs in the feed's order; a Google feed has none. */
  params: Array<{ name: string; value: string }>
}

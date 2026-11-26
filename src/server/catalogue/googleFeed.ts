// A product from a Google Merchant feed entry (Bonami): `g:` fields, price with its currency,
// availability, and the sizes the feed states (`product_length` is a length, not a depth).
import {
  first,
  httpOrHttps,
  httpsOnly,
  isCurrency,
  minorUnits,
  sizeOf,
  words,
} from './feedValues'
import type { Currency, FeedEntry, FeedProduct } from './types'

/** "1299.00 CZK" as an amount in the smallest unit and its currency; null for anything else. */
export function priceFrom(
  text: string | null,
): { price: number; currency: Currency } | null {
  if (text === null) return null
  const match = /^(.{1,20}?)\s*([A-Z]{3})$/.exec(text.trim())
  if (!match || !isCurrency(match[2])) return null
  const price = minorUnits(match[1])
  return price === null ? null : { price, currency: match[2] }
}

const ORDERABLE = new Set(['in_stock', 'in stock', 'preorder', 'backorder'])

export function productFromGoogle(entry: FeedEntry): FeedProduct | null {
  const id = first(entry, 'g:id')
  const name = first(entry, 'g:title', 'title')
  const url = httpOrHttps(first(entry, 'g:link', 'link'))
  const price =
    priceFrom(first(entry, 'g:sale_price')) ??
    priceFrom(first(entry, 'g:price'))
  if (id === null || name === null || url === null || price === null)
    return null
  const fields: FeedProduct['fields'] = {}
  const width = sizeOf(first(entry, 'g:product_width'))
  const height = sizeOf(first(entry, 'g:product_height'))
  const length = sizeOf(first(entry, 'g:product_length'))
  if (width !== undefined) fields.width = width
  if (height !== undefined) fields.height = height
  if (length !== undefined) fields.length = length
  return {
    shopProductId: id,
    groupId: first(entry, 'g:item_group_id'),
    name,
    url,
    imageUrl: httpsOnly(first(entry, 'g:image_link')),
    ...price,
    orderable: ORDERABLE.has(
      (first(entry, 'g:availability') ?? '').toLowerCase(),
    ),
    deliveryDays: null,
    category: first(entry, 'g:product_type', 'g:google_product_category') ?? '',
    description: first(entry, 'g:description', 'description') ?? '',
    colour: first(entry, 'g:color'),
    materials: words(first(entry, 'g:material'), /\//),
    fields,
  }
}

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
  const match = /^(.{1,20}?)\s*([A-Z]{3}|Kč)$/.exec(text.trim())
  if (!match) return null
  const currency = match[2] === 'Kč' ? 'CZK' : match[2]
  if (!isCurrency(currency)) return null
  const price = minorUnits(match[1])
  return price === null ? null : { price, currency }
}

const ORDERABLE = new Set(['in_stock', 'in stock', 'preorder', 'backorder'])

/** Whether a sale holds now: no window means it does; a window that cannot be read means it does not. */
function saleHolds(window: string | null, now: Date): boolean {
  if (window === null) return true
  const ends = window.split('/')
  if (ends.length !== 2) return false
  // "2026-11-20T01:00+0100" is read as "+01:00".
  const [from, to] = ends.map((end) =>
    Date.parse(end.trim().replace(/([+-]\d{2})(\d{2})$/, '$1:$2')),
  )
  if (Number.isNaN(from) || Number.isNaN(to)) return false
  return from <= now.getTime() && now.getTime() <= to
}

export function productFromGoogle(
  entry: FeedEntry,
  now: Date = new Date(),
): FeedProduct | null {
  const id = first(entry, 'g:id')
  const name = first(entry, 'g:title', 'title')
  const url = httpOrHttps(first(entry, 'g:link', 'link'))
  const regular = priceFrom(first(entry, 'g:price'))
  const sale = saleHolds(first(entry, 'g:sale_price_effective_date'), now)
    ? priceFrom(first(entry, 'g:sale_price'))
    : null
  // A sale price counts only below the price, in the same currency.
  const onSale =
    sale !== null &&
    (regular === null ||
      (sale.currency === regular.currency && sale.price < regular.price))
  const price = onSale ? sale : regular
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
    oldPrice: onSale && regular !== null ? regular.price : null,
    orderable: ORDERABLE.has(
      (first(entry, 'g:availability') ?? '').toLowerCase(),
    ),
    deliveryDays: null,
    category: first(entry, 'g:product_type', 'g:google_product_category') ?? '',
    description: first(entry, 'g:description', 'description') ?? '',
    colour: first(entry, 'g:color'),
    materials: words(first(entry, 'g:material'), /\//),
    fields,
    images: entry.fields['g:additional_image_link'] ?? [],
    params: [],
  }
}

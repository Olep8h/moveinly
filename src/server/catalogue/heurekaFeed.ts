// A product from a Heureka feed item (Nejlevnějšínábytek, Kondela, Tvojregal): the price has no
// currency of its own (the shop's is given), sizes and colour come as PARAM pairs, and the
// delivery time as days or a date. A Heureka feed lists only what can be ordered.
import {
  first,
  httpOrHttps,
  httpsOnly,
  minorUnits,
  sizeOf,
  words,
} from './feedValues'
import type { Currency, FeedEntry, FeedProduct } from './types'

const DAY = 24 * 60 * 60 * 1000

const SIDE_NAMES: Partial<Record<string, 'width' | 'depth' | 'height'>> = {
  šířka: 'width',
  šírka: 'width',
  hloubka: 'depth',
  hĺbka: 'depth',
  výška: 'height',
}
const COLOUR_NAMES = new Set(['barva', 'farba'])

function deliveryDays(text: string | null, now: Date): number | null {
  if (text === null) return null
  if (/^\d{1,3}$/.test(text)) return Number(text)
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) {
    const date = Date.parse(text)
    if (Number.isNaN(date)) return null
    return Math.max(0, Math.ceil((date - now.getTime()) / DAY))
  }
  return null
}

export interface HeurekaOptions {
  /** The unit of a size given as a bare number ("180"), for a shop that always writes them so. */
  bareUnit?: 'cm'
}

/** A size parameter's value: "80 cm", or a bare number in the shop's own unit. */
function paramSize(
  value: string,
  bareUnit: 'cm' | undefined,
): number | undefined {
  if (bareUnit && /^\s{0,5}\d{1,4}(?:[.,]\d{1,2})?\s{0,5}$/.test(value))
    return sizeOf(`${value.trim()} ${bareUnit}`)
  return sizeOf(value)
}

export function productFromHeureka(
  entry: FeedEntry,
  currency: Currency,
  now: Date = new Date(),
  options: HeurekaOptions = {},
): FeedProduct | null {
  const id = first(entry, 'ITEM_ID')
  const name = first(entry, 'PRODUCTNAME', 'PRODUCT')
  const url = httpOrHttps(first(entry, 'URL'))
  const priceText = first(entry, 'PRICE_VAT', 'PRICE')
  const price = priceText === null ? null : minorUnits(priceText)
  if (id === null || name === null || url === null || price === null)
    return null
  const originalText = first(entry, 'ORIGINALPRICE')
  const original = originalText === null ? null : minorUnits(originalText)
  const fields: FeedProduct['fields'] = {}
  let colour: string | null = null
  const materials: string[] = []
  for (const { name: paramName, value } of entry.params) {
    const key = paramName.toLowerCase()
    const side = SIDE_NAMES[key]
    if (side) {
      const size = paramSize(value, options.bareUnit)
      if (size !== undefined && fields[side] === undefined) fields[side] = size
    } else if (COLOUR_NAMES.has(key)) colour ??= value
    else if (/^materi[aá]l/.test(key)) materials.push(...words(value, /,/))
  }
  return {
    shopProductId: id,
    groupId: first(entry, 'ITEMGROUP_ID'),
    name,
    url,
    imageUrl: httpsOnly(first(entry, 'IMGURL')),
    price,
    oldPrice: original !== null && original > price ? original : null,
    currency,
    orderable: true,
    deliveryDays: deliveryDays(first(entry, 'DELIVERY_DATE'), now),
    category: first(entry, 'CATEGORYTEXT') ?? '',
    description: first(entry, 'DESCRIPTION') ?? '',
    colour,
    materials,
    fields,
    // Kondela puts all of them in one element, split by ";"; Tvojregal repeats the element.
    images: (entry.fields.IMGURL_ALTERNATIVE ?? []).flatMap((text) =>
      words(text, /;/),
    ),
    params: entry.params,
  }
}

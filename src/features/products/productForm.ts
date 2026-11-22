// The product form as data: what is typed (text), and what it means for the plan. Pure, so
// the rules of the form can be tested without a browser.
import { parseLengthToMm, parsePrice } from '#/domain'
import { priceText } from './price'
import type { Product } from '#/domain'
import type { ProductInput } from '#/features/editor/state/editorStore'
import type { ProductDraft } from '#/server/products/parse'

export interface ProductFormValues {
  url: string
  name: string
  price: string
  currency: string
  store: string
  /** Centimetres, as typed. */
  width: string
  depth: string
  height: string
  note: string
  /** Not edited by hand: it comes with a product read from a shop's page. */
  imageUrl: string
}

export type ProductField =
  'url' | 'name' | 'price' | 'width' | 'depth' | 'height'

const centimetres = (mm: number | undefined) =>
  mm === undefined ? '' : String(mm / 10)

export function emptyValues(currency: string, name = ''): ProductFormValues {
  return {
    url: '',
    name,
    price: '',
    currency,
    store: '',
    width: '',
    depth: '',
    height: '',
    note: '',
    imageUrl: '',
  }
}

/** The form filled from a product of the plan. */
export function valuesOf(
  product: Product,
  fallbackCurrency: string,
): ProductFormValues {
  const currency = product.currency ?? fallbackCurrency
  return {
    url: product.url ?? '',
    name: product.name,
    price:
      product.price === undefined ? '' : priceText(product.price, currency),
    currency,
    store: product.store ?? '',
    width: centimetres(product.width),
    depth: centimetres(product.depth),
    height: centimetres(product.height),
    note: product.note ?? '',
    imageUrl: product.imageUrl ?? '',
  }
}

/**
 * The form after a shop's page was read: what the page says replaces what was typed, what it
 * does not say stays. The note is the user's own and is never touched.
 */
export function withLookup(
  values: ProductFormValues,
  found: ProductDraft,
): ProductFormValues {
  const currency = found.currency ?? values.currency
  return {
    ...values,
    url: found.url,
    name: found.name,
    store: found.store,
    imageUrl: found.imageUrl ?? '',
    currency,
    price:
      found.price === undefined
        ? values.price
        : priceText(found.price, currency),
    width: found.width === undefined ? values.width : centimetres(found.width),
    depth: found.depth === undefined ? values.depth : centimetres(found.depth),
    height:
      found.height === undefined ? values.height : centimetres(found.height),
  }
}

/** What to say about the size after a shop's page was read: where it was found, or that it was not. */
export type SizeNote =
  | { source: NonNullable<ProductDraft['sizeSource']>; isComplete: boolean }
  | 'not-found'

export function sizeNoteOf(found: ProductDraft): SizeNote {
  if (found.sizeSource === undefined) return 'not-found'
  return {
    source: found.sizeSource,
    isComplete:
      found.width !== undefined &&
      found.depth !== undefined &&
      found.height !== undefined,
  }
}

/** True when the text is the address of a page on the web. */
export function isWebAddress(text: string): boolean {
  try {
    return ['http:', 'https:'].includes(new URL(text.trim()).protocol)
  } catch {
    return false
  }
}

/**
 * What the form means: a product for the plan, or the fields that cannot be understood.
 * An empty optional field is `undefined`, which clears it on an existing product.
 */
export function inputOf(
  values: ProductFormValues,
): { ok: true; input: ProductInput } | { ok: false; invalid: ProductField[] } {
  const invalid: ProductField[] = []
  const text = (value: string) =>
    value.trim() === '' ? undefined : value.trim()

  const name = values.name.trim()
  if (name === '') invalid.push('name')
  const url = text(values.url)
  if (url !== undefined && !isWebAddress(url)) invalid.push('url')

  let price: number | undefined
  if (values.price.trim() !== '') {
    const parsed = parsePrice(values.price, values.currency)
    if (parsed === null) invalid.push('price')
    else price = parsed
  }
  const size = (field: 'width' | 'depth' | 'height') => {
    if (values[field].trim() === '') return undefined
    const mm = parseLengthToMm(values[field], 'cm')
    if (mm === null) invalid.push(field)
    return mm ?? undefined
  }
  const width = size('width')
  const depth = size('depth')
  const height = size('height')
  if (invalid.length > 0) return { ok: false, invalid }

  return {
    ok: true,
    input: {
      name,
      url,
      store: text(values.store),
      price,
      // A currency without a price says nothing.
      currency: price === undefined ? undefined : values.currency,
      imageUrl: text(values.imageUrl),
      width,
      depth,
      height,
      note: text(values.note),
    },
  }
}

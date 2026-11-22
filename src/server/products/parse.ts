// Reads what a shop's page says about its product, from the markup shops put there for search
// engines and link previews: JSON-LD (schema.org Product) first, OpenGraph tags for the rest.
// The product's size is also looked for in the page's table of characteristics and in its
// description (`sizes.ts`). Nothing is guessed; what is not there the user fills in.
import { parsePrice } from '#/domain'
import { findSizes } from './sizes'
import type { SizeSource } from './sizes'

export interface ProductDraft {
  name: string
  url: string
  store: string
  imageUrl?: string
  /** In the smallest unit of `currency`. */
  price?: number
  currency?: string
  /** Millimetres. */
  width?: number
  depth?: number
  height?: number
  /** Where the size was read from; absent when no side was found. */
  sizeSource?: SizeSource
}

const MAX_NAME_LENGTH = 200
const MAX_STORE_LENGTH = 100
const MAX_DESCRIPTION_LENGTH = 2000
/** How much of a page is searched for the tags of its head. */
const HEAD_LENGTH = 300_000
/** The longest JSON-LD block that is read. */
const MAX_JSON_LD_LENGTH = 200_000

type Json = Record<string, unknown>
const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const list = (value: unknown): unknown[] =>
  Array.isArray(value) ? value : value === undefined ? [] : [value]

const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
}

/** Text as a person would read it: entities decoded, tags and extra space gone. */
function plainText(value: unknown, limit: number): string | undefined {
  if (typeof value !== 'string' && typeof value !== 'number') return undefined
  // Cut first: a "name" of a megabyte of angle brackets must not cost anything to clean.
  const text = String(value)
    .slice(0, limit * 8)
    .replace(/&#(\d+);/g, (_all, code: string) => fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_all, code: string) =>
      fromCodePoint(parseInt(code, 16)),
    )
    .replace(/&([a-z]+);/gi, (all, name: string) => ENTITIES[name] ?? all)
    .replace(/<[^<>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (text === '') return undefined
  // Not through the middle of a character that takes two units (an emoji): half of one cannot be stored.
  const cut = text.slice(0, limit).replace(/[\uD800-\uDBFF]$/, '')
  return cut.trim() || undefined
}

function fromCodePoint(code: number): string {
  try {
    return String.fromCodePoint(code)
  } catch {
    return ''
  }
}

/** An image address on the web, as https; undefined for anything else. */
function imageAddress(value: unknown, pageUrl: string): string | undefined {
  const raw = isObject(value) ? (value.url ?? value.contentUrl) : value
  if (typeof raw !== 'string' || raw.trim() === '') return undefined
  try {
    const url = new URL(raw.trim(), pageUrl)
    if (url.protocol === 'http:') url.protocol = 'https:'
    return url.protocol === 'https:' && url.href.length <= 2000
      ? url.href
      : undefined
  } catch {
    return undefined
  }
}

/** Every object in the page's JSON-LD blocks, graphs and lists unfolded. */
function jsonLdObjects(html: string): Json[] {
  const found: Json[] = []
  const visit = (value: unknown, depth: number) => {
    if (depth > 4) return
    for (const entry of list(value)) {
      if (!isObject(entry)) continue
      found.push(entry)
      if ('@graph' in entry) visit(entry['@graph'], depth + 1)
    }
  }
  // Found by plain search, not by a pattern over the whole page: a shop's page can be over a
  // megabyte, with this block at its very end, and the server has little time for each request.
  // Searched as written (markup is in lower case everywhere that matters): no copy of the page is made.
  let from = 0
  for (let block = 0; block < 20; block++) {
    const marker = html.indexOf('application/ld+json', from)
    if (marker === -1) break
    // The marker must sit inside a script tag, not in some text about markup.
    if (html.lastIndexOf('<script', marker) < html.lastIndexOf('>', marker)) {
      from = marker + 1
      continue
    }
    const start = html.indexOf('>', marker)
    const end = start === -1 ? -1 : html.indexOf('</script', start)
    if (end === -1) break
    from = end
    // A description of one product is a few kilobytes; a huge block is something else.
    if (end - start > MAX_JSON_LD_LENGTH) continue
    try {
      visit(JSON.parse(html.slice(start + 1, end)), 0)
    } catch {
      // A block that is not JSON is as good as absent.
    }
  }
  return found
}

const isProduct = (entry: Json) =>
  list(entry['@type']).some(
    (type) => typeof type === 'string' && /(^|[/#:])Product$/.test(type),
  )

/** No tag of a head is longer than this; a longer one is not looked at. */
const MAX_TAG_LENGTH = 4000
const MAX_META_TAGS = 400

/**
 * The text between `open` (the start of a tag, as "<title") and the `close` that follows it,
 * each found by plain search: a page made to be slow to search gets no pattern to be slow in.
 */
function tagsStarting(
  head: string,
  open: string,
  limit: number,
): Array<{ tag: string; end: number }> {
  const lower = head.toLowerCase()
  const found: Array<{ tag: string; end: number }> = []
  let from = 0
  while (found.length < limit) {
    const start = lower.indexOf(open, from)
    if (start === -1) break
    const end = lower.indexOf('>', start)
    if (end === -1) break
    from = end + 1
    if (end - start <= MAX_TAG_LENGTH)
      found.push({ tag: head.slice(start, end + 1), end })
  }
  return found
}

/** `<meta property|name="..." content="...">`, by key, first one wins. */
function metaTags(head: string): Map<string, string> {
  const tags = new Map<string, string>()
  for (const { tag } of tagsStarting(head, '<meta', MAX_META_TAGS)) {
    const attribute = (name: string): string | undefined => {
      const match = new RegExp(
        `\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`,
        'i',
      ).exec(tag)
      // One of the two groups matched: the value in double quotes, or in single ones.
      const [, double, single] = (match ?? []) as Array<string | undefined>
      return double ?? single
    }
    const key = (attribute('property') ?? attribute('name'))?.toLowerCase()
    const content = attribute('content')
    if (key && content !== undefined && !tags.has(key)) tags.set(key, content)
  }
  return tags
}

/** The text of the page's `<title>`. */
function pageTitle(head: string): string | undefined {
  const [title] = tagsStarting(head, '<title', 1) as Array<
    { tag: string; end: number } | undefined
  >
  if (!title) return undefined
  const rest = head.slice(title.end + 1, title.end + 1 + MAX_TAG_LENGTH)
  const close = rest.toLowerCase().indexOf('</title')
  return close === -1 ? undefined : rest.slice(0, close)
}

function priceOf(
  amount: unknown,
  currency: unknown,
): { price: number; currency: string } | undefined {
  if (typeof currency !== 'string') return undefined
  const code = currency.trim().toUpperCase()
  if (!/^[A-Z]{3}$/.test(code)) return undefined
  if (typeof amount !== 'string' && typeof amount !== 'number') return undefined
  // Markup for programs writes a plain number ("1299.0000"): that is read exactly. Anything
  // else is a price as people write it.
  const isPlain =
    typeof amount === 'string' && /^\s*\d+(\.\d+)?\s*$/.test(amount)
  const price = parsePrice(isPlain ? Number(amount) : amount, code)
  return price === null ? undefined : { price, currency: code }
}

/**
 * The price from an offer's `priceSpecification`: the one to pay now. A crossed-out or list
 * price beside it is what the product used to cost.
 */
function specifiedPrice(
  specification: unknown,
): { price: number; currency: string } | undefined {
  const prices = list(specification)
    .filter(isObject)
    .filter(
      (entry) =>
        typeof entry.priceType !== 'string' ||
        !/(Strikethrough|List|MSRP|Regular)Price$/i.test(entry.priceType),
    )
    .map((entry) => priceOf(entry.price, entry.priceCurrency))
    .filter((price) => price !== undefined)
  return prices.sort((a, b) => a.price - b.price).at(0)
}

/**
 * What the page at `pageUrl` says about its product; null when it says nothing usable (not
 * even a title). Every value is checked: the page is somebody else's text.
 */
export function parseProductPage(
  html: string,
  pageUrl: string,
): ProductDraft | null {
  const product = jsonLdObjects(html).find(isProduct)
  // Tags for link previews and the title are in the head of the page: its start.
  const head = html.slice(0, HEAD_LENGTH)
  const meta = metaTags(head)

  const name =
    plainText(product?.name, MAX_NAME_LENGTH) ??
    plainText(meta.get('og:title'), MAX_NAME_LENGTH) ??
    plainText(pageTitle(head), MAX_NAME_LENGTH)
  if (name === undefined) return null

  const offer = list(product?.offers).find(isObject)
  const price =
    priceOf(offer?.price ?? offer?.lowPrice, offer?.priceCurrency) ??
    specifiedPrice(offer?.priceSpecification) ??
    priceOf(
      meta.get('product:price:amount') ?? meta.get('og:price:amount'),
      meta.get('product:price:currency') ?? meta.get('og:price:currency'),
    )
  const imageUrl =
    list(product?.image)
      .map((image) => imageAddress(image, pageUrl))
      .find((address) => address !== undefined) ??
    imageAddress(
      meta.get('og:image:secure_url') ?? meta.get('og:image'),
      pageUrl,
    )
  // The size: from the product data, else from the page's table of characteristics, else
  // from what the page says about the product in words.
  const size = findSizes({
    product,
    html,
    texts: [
      plainText(product?.description, MAX_DESCRIPTION_LENGTH),
      plainText(meta.get('og:description'), MAX_DESCRIPTION_LENGTH),
      plainText(meta.get('description'), MAX_DESCRIPTION_LENGTH),
      name,
    ],
  })
  const { source: sizeSource, ...sides } = size ?? { source: undefined }

  return {
    name,
    url: pageUrl,
    store:
      plainText(meta.get('og:site_name'), MAX_STORE_LENGTH) ??
      new URL(pageUrl).hostname.replace(/^www\./, ''),
    ...(imageUrl ? { imageUrl } : {}),
    ...(price ?? {}),
    ...sides,
    ...(sizeSource ? { sizeSource } : {}),
  }
}

// Fetching a shop's page for the user who pasted its link. The address comes from outside, so
// it is checked before every request (also after a redirect): only public sites on the web,
// never an address that could lead into a private network. Only the start of the page is
// read, and nothing of the visitor (cookies, address) is sent along.
import { parseProductPage } from './parse'
import type { ProductDraft } from './parse'

/**
 * This much of a page is read at most. Large shops put the description of the product at the
 * very end of a page of more than a megabyte, so the limit cannot be small.
 */
export const MAX_PAGE_BYTES = 2_000_000
const MAX_URL_LENGTH = 2000
const MAX_REDIRECTS = 3
const TIMEOUT_MS = 7000

export type ProductLookup =
  | { status: 'ok'; product: ProductDraft }
  /** Not an address of a page on the web. */
  | { status: 'invalid-url' }
  /** The shop did not answer, or refused (many shops refuse automated visitors). */
  | { status: 'unreachable' }
  /** The page says nothing about a product in a way a program can read. */
  | { status: 'nothing-found' }

/**
 * The address as a URL when it is a page of a public site; null otherwise.
 * A public name can still be made to resolve to a private address. A deployed Worker cannot
 * reach such addresses, so that leads nowhere there; on a developer's machine (`pnpm dev`)
 * it could reach a server of that machine on port 80 or 443.
 */
export function publicWebAddress(input: string): URL | null {
  const text = input.trim()
  if (text === '' || text.length > MAX_URL_LENGTH) return null
  let url: URL
  try {
    url = new URL(text)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  if (url.username !== '' || url.password !== '' || url.port !== '') return null
  const host = url.hostname.toLowerCase()
  // A name of a site: labels of letters, digits and hyphens, ending in a top-level domain made
  // of letters. That leaves out every way of writing an IP address (dotted, a bare number,
  // hexadecimal, IPv6 in brackets) and names without a dot (`localhost`, a machine nearby).
  if (
    !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z]$/.test(
      host,
    )
  )
    return null
  if (
    /\.(?:local|localhost|internal|intranet|lan|home|corp|test|invalid|onion)$/.test(
      host,
    )
  )
    return null
  url.hash = ''
  return url
}

/** The start of a response's text: at most `limit` bytes are read, the rest is not waited for. */
async function readStart(response: Response, limit: number): Promise<string> {
  const reader = response.body?.getReader()
  if (!reader) return ''
  const decoder = new TextDecoder()
  let text = ''
  let length = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    length += value.byteLength
    text += decoder.decode(value, { stream: true })
    if (length >= limit) {
      await reader.cancel().catch(() => undefined)
      break
    }
  }
  return text
}

/** Looks up the product a link points at. Never throws. */
export async function lookUpProduct(
  address: string,
  locale: string,
): Promise<ProductLookup> {
  const first = publicWebAddress(address)
  if (!first) return { status: 'invalid-url' }
  let url: URL = first
  const headers = {
    accept: 'text/html,application/xhtml+xml',
    'accept-language': `${locale},en;q=0.7`,
    'user-agent': 'Mozilla/5.0 (compatible; LinkPreview/1.0)',
  }
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const response: Response = await fetch(url.href, {
        headers,
        redirect: 'manual',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location')
        await response.body?.cancel().catch(() => undefined)
        const next: URL | null = location
          ? publicWebAddress(new URL(location, url).href)
          : null
        if (!next) return { status: 'unreachable' }
        url = next
        continue
      }
      if (!response.ok) {
        await response.body?.cancel().catch(() => undefined)
        return { status: 'unreachable' }
      }
      if (!/html/i.test(response.headers.get('content-type') ?? '')) {
        await response.body?.cancel().catch(() => undefined)
        return { status: 'nothing-found' }
      }
      const html = await readStart(response, MAX_PAGE_BYTES)
      const product = parseProductPage(html, url.href)
      return product ? { status: 'ok', product } : { status: 'nothing-found' }
    }
    return { status: 'unreachable' }
  } catch {
    return { status: 'unreachable' }
  }
}

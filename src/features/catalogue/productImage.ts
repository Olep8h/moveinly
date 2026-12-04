import { productImageAddress } from '#/server/productImages/hosts'

/**
 * Where the browser takes a product's picture from: a catalogue shop's picture through our Worker
 * (`/api/product-image`), so that shop does not see the visitor until they follow a Shop link; a
 * path of our own as it is. A picture of a product a person added by a link to a shop outside the
 * catalogue comes from that shop's site, as it did before (owner, 2026-12-03; the privacy text
 * says so): the proxy fetches only the catalogue's hosts. So does a picture of a catalogue shop whose
 * host refuses our Worker (`direct` in `hosts.ts`: Kondela). Anything but an https address shows nothing.
 */
export function productImageSrc(url: string | null): string | null {
  if (url === null || url === '') return null
  // `//host` and `/\host` are other sites to a browser, not paths of ours.
  if (url.startsWith('/') && !/^\/[/\\]/.test(url)) return url
  const picture = productImageAddress(url)
  if (picture) return `/api/product-image?u=${encodeURIComponent(picture.href)}`
  return isHttps(url) ? url : null
}

function isHttps(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:'
  } catch {
    return false
  }
}

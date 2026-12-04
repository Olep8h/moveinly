// The hosts our Worker fetches product pictures from (`/api/product-image`): the picture servers
// of the catalogue's shops, as their feeds name them. Taken from the catalogue's `image_url` and
// `images` on the preview branch (2026-12-03, a copy of production):
//   1.bonami.cz 25 414 + 171 106, 1.bonami.sk 25 430 + 171 054,
//   www.nejlevnejsinabytek.cz 11 088 + 11 001, obrazky.kondela.sk 9 766 + 57 665 (CZ and SK),
//   cdn.myshoptet.com 513 + 3 563 (Tvojregal, under its own folder).
// Plain data, also read in the browser: a picture of any other host is not shown (the visitor's
// browser never asks a shop's server), and the Worker answers 404 for it, so it is never a way to
// fetch the web. A new shop of the catalogue gets its line here (a test checks every shop has one).
// A host marked `direct` is not fetched by the Worker: the browser loads its pictures from the shop
// itself (`referrerPolicy="no-referrer"`), as for a product added by a link, and the privacy text
// names it. Kondela (2026-12-04, owner): its Cloudflare answers every request from a Worker 403.
import type { ShopId } from '../catalogue/types'

export interface ProductImageHost {
  /** The host name exactly; no other host under it is taken. */
  host: string
  /** A shared host (a shop platform's CDN) is taken only under the shop's own folder. */
  pathPrefix?: string
  /** The catalogue's shops whose pictures are there. */
  shops: readonly ShopId[]
  /** Loaded by the visitor's browser from the shop, not through our Worker. */
  direct?: true
}

export const PRODUCT_IMAGE_HOSTS: readonly ProductImageHost[] = [
  { host: '1.bonami.cz', shops: ['bonami-cz'] },
  { host: '1.bonami.sk', shops: ['bonami-sk'] },
  { host: 'www.nejlevnejsinabytek.cz', shops: ['nejlevnejsinabytek-cz'] },
  {
    host: 'obrazky.kondela.sk',
    shops: ['kondela-cz', 'kondela-sk'],
    direct: true,
  },
  {
    host: 'cdn.myshoptet.com',
    pathPrefix: '/usr/www.tvojregal.sk/',
    shops: ['tvojregal-sk'],
  },
]

const MAX_ADDRESS_LENGTH = 2000

/**
 * The address as a URL when it is a picture on one of the shops' picture hosts the Worker fetches
 * (not a `direct` one; https, no port,
 * no user, the fragment dropped); null for anything else.
 */
export function productImageAddress(address: string): URL | null {
  if (address.length > MAX_ADDRESS_LENGTH || !address.startsWith('https://'))
    return null
  let url: URL
  try {
    url = new URL(address)
  } catch {
    return null
  }
  if (url.protocol !== 'https:') return null
  if (url.username !== '' || url.password !== '' || url.port !== '') return null
  const entry = PRODUCT_IMAGE_HOSTS.find((item) => item.host === url.hostname)
  if (!entry || entry.direct) return null
  if (entry.pathPrefix !== undefined) {
    // The parser has already resolved "." and ".." (also written as %2e); an encoded slash or
    // backslash could still be read as one by the host's server, so it is not taken.
    if (!url.pathname.startsWith(entry.pathPrefix)) return null
    if (/%2f|%5c/i.test(url.pathname)) return null
  }
  url.hash = ''
  return url
}

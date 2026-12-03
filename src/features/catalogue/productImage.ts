import { productImageAddress } from '#/server/productImages/hosts'

/**
 * Where the browser takes a product's picture from: a shop's picture through our Worker
 * (`/api/product-image`), so the shop does not see the visitor until they follow a Shop link;
 * a path of our own as it is. A picture of any other host (a product added by a link to a shop
 * outside the catalogue) is not shown: the browser would have to ask that host for it.
 */
export function productImageSrc(url: string | null): string | null {
  if (url === null || url === '') return null
  // `//host` and `/\host` are other sites to a browser, not paths of ours.
  if (url.startsWith('/') && !/^\/[/\\]/.test(url)) return url
  const picture = productImageAddress(url)
  return picture
    ? `/api/product-image?u=${encodeURIComponent(picture.href)}`
    : null
}

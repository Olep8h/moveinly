// The address a page hands on as the way back to it (sign-in, the country for prices).

/**
 * The way back to this page (an address with its search): the same, without the product view.
 * Coming back from the account page shows the list, not the view it was opened over.
 */
export function returnAddress(href: string): string {
  const hashAt = href.indexOf('#')
  const hash = hashAt === -1 ? '' : href.slice(hashAt)
  const beforeHash = hashAt === -1 ? href : href.slice(0, hashAt)
  const searchAt = beforeHash.indexOf('?')
  if (searchAt === -1) return href
  const kept = beforeHash
    .slice(searchAt + 1)
    .split('&')
    .filter((part) => part.split('=')[0] !== 'product')
  const path = beforeHash.slice(0, searchAt)
  return `${path}${kept.length === 0 ? '' : `?${kept.join('&')}`}${hash}`
}

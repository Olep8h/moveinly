// When the next page of results may be asked for. A failed next page leaves `hasNextPage` on,
// so without this rule every effect that wants more would ask again at once, at network speed.

/** The most pages one result brings by itself to fill a list that shows too few cards. */
export const AUTO_PAGES = 5

/**
 * Who asks: `fill` (a list showing too few cards, or one shorter than its box), `near-end`
 * (the end of the page's grid came on screen) or `person` (a scroll in the panel, "Try again").
 */
export type MoreAsk = 'fill' | 'near-end' | 'person'

export function mayFetchMore(input: {
  hasNextPage: boolean
  isFetchingNextPage: boolean
  isFetchNextPageError: boolean
  /** Pages of this result already loaded. */
  pages: number
  asked: MoreAsk
}): boolean {
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, asked } = input
  if (!hasNextPage || isFetchingNextPage) return false
  if (asked === 'person') return true
  if (isFetchNextPageError) return false
  return asked !== 'fill' || input.pages < AUTO_PAGES
}

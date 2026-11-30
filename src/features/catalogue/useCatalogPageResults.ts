import { useCallback, useMemo, useState } from 'react'
import { catalogueQueryKey } from './catalogueQuery'
import { CatalogueUnavailable } from './remote'
import { useCatalogueSearch } from './useCatalogueSearch'
import { useNextPage } from './useNextPage'
import type { CatalogueFilters } from './catalogueQuery'
import type { CatalogueCardView, CatalogueUnavailableReason } from './remote'

/**
 * The page's cards for one set of filters, a page of 24 at a time, each card once. While a new
 * set loads, the old one stays (dimmed); `shownKey` changes only when the new one has come, so
 * the cards come in once per result and never again when the grid mounts them while scrolling.
 */
export function useCatalogPageResults(input: {
  ownerId: string | null
  filters: CatalogueFilters
  enabled: boolean
}) {
  const { ownerId, filters, enabled } = input
  const search = useCatalogueSearch({
    ownerId,
    filters,
    place: null,
    outside: false,
    enabled,
  })
  const { cards, pageOf } = useMemo(() => {
    const seen = new Map<string, number>()
    const list: CatalogueCardView[] = []
    search.data?.pages.forEach((page, at) => {
      for (const card of page.results) {
        if (seen.has(card.id)) continue
        seen.set(card.id, at)
        list.push(card)
      }
    })
    return { cards: list, pageOf: seen }
  }, [search.data])

  const askedKey = JSON.stringify(
    catalogueQueryKey(ownerId, filters, null, false),
  )
  const [shownKey, setShownKey] = useState(askedKey)
  if (search.data && !search.isPlaceholderData && shownKey !== askedKey)
    setShownKey(askedKey)

  const error: CatalogueUnavailableReason | null =
    search.error === null
      ? null
      : search.error instanceof CatalogueUnavailable
        ? search.error.reason
        : 'unavailable'

  const next = useNextPage(search)
  const ask = next.ask
  // Stable between renders: the grid asks for more from an effect that depends on it.
  const loadMore = useCallback(() => ask('near-end'), [ask])

  return {
    cards,
    pageOf: (card: CatalogueCardView) => pageOf.get(card.id) ?? 0,
    shownKey,
    /** The market the server searched. */
    market: search.data?.pages[0]?.market ?? null,
    hasResult: search.data !== undefined,
    isRefreshing: search.isPlaceholderData,
    error,
    retry: next.retry,
    hasMore: search.hasNextPage,
    loadMore,
  }
}

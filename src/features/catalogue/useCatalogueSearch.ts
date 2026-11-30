import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import {
  catalogueQueryKey,
  catalogueQueryOptions,
  searchBody,
} from './catalogueQuery'
import { CatalogueUnavailable, searchCatalogue } from './remote'
import type { CatalogueFilters } from './catalogueQuery'
import type { PlaceLimits } from '#/domain'

/**
 * The catalogue's results for one set of filters, a page at a time. The key holds the whole
 * query but the cursor, so a late answer for old filters lands under the old key and never in
 * the new list; while the new list loads, the old one stays on screen.
 */
export function useCatalogueSearch({
  ownerId,
  filters,
  place,
  outside,
  enabled = true,
}: {
  ownerId: string | null
  filters: CatalogueFilters
  place: PlaceLimits | null
  outside: boolean
  enabled?: boolean
}) {
  return useInfiniteQuery({
    queryKey: catalogueQueryKey(ownerId, filters, place, outside),
    queryFn: ({ pageParam, signal }) => {
      if (ownerId === null) throw new CatalogueUnavailable('signed-out')
      return searchCatalogue(
        ownerId,
        searchBody(filters, place, outside, pageParam),
        signal,
      )
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: enabled && ownerId !== null && filters.kinds.length > 0,
    placeholderData: keepPreviousData,
    ...catalogueQueryOptions,
    // Asking again helps only when the server was not there; the rest will answer the same.
    retry: (count, error) =>
      error instanceof CatalogueUnavailable &&
      error.reason === 'unavailable' &&
      count < 1,
  })
}

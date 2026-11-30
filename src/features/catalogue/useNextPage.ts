import { useCallback } from 'react'
import { mayFetchMore } from './morePages'
import type { useCatalogueSearch } from './useCatalogueSearch'
import type { MoreAsk } from './morePages'

/**
 * Asking one search for its next page by the rule of `mayFetchMore`. Both functions keep their
 * identity while the search's state stays, so effects may depend on them.
 */
export function useNextPage(search: ReturnType<typeof useCatalogueSearch>) {
  const {
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
    refetch,
  } = search
  const pages = search.data?.pages.length ?? 0
  const ask = useCallback(
    (asked: MoreAsk) => {
      const may = mayFetchMore({
        hasNextPage,
        isFetchingNextPage,
        isFetchNextPageError,
        pages,
        asked,
      })
      if (may) void fetchNextPage()
    },
    [
      hasNextPage,
      isFetchingNextPage,
      isFetchNextPageError,
      pages,
      fetchNextPage,
    ],
  )
  /** "Try again": a failed next page is asked for again, and the pages already here stay. */
  const retry = useCallback(() => {
    if (isFetchNextPageError) ask('person')
    else void refetch()
  }, [isFetchNextPageError, ask, refetch])
  return { ask, retry }
}

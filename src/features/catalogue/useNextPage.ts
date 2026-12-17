import { useCallback, useState } from 'react'
import { mayFetchMore } from './morePages'
import { createOneAtATime } from './oneAtATime'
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
  const { data } = search
  const pages = data?.pages.length ?? 0
  const [oneAtATime] = useState(createOneAtATime)
  const ask = useCallback(
    (asked: MoreAsk) => {
      const may = mayFetchMore({
        hasNextPage,
        isFetchingNextPage,
        isFetchNextPageError,
        pages,
        asked,
      })
      if (may) oneAtATime(data, () => fetchNextPage())
    },
    [
      hasNextPage,
      isFetchingNextPage,
      isFetchNextPageError,
      pages,
      data,
      oneAtATime,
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

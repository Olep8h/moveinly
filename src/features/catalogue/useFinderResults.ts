import { useCallback, useEffect, useMemo, useState } from 'react'
import { catalogueQueryKey } from './catalogueQuery'
import { placeJudge, reachFor } from './placeJudge'
import { placeList } from './placeList'
import { searchMark } from './resultsAnnouncement'
import { CatalogueUnavailable } from './remote'
import { useCatalogueSearch } from './useCatalogueSearch'
import { useNextPage } from './useNextPage'
import { useSettledPlan } from './useSettledPlan'
import type { PlaceLimits } from '#/domain'
import type { CatalogueFilters } from './catalogueQuery'
import type { MoreAsk } from './morePages'
import type { CatalogueCardView, CatalogueUnavailableReason } from './remote'

/** A page that leaves fewer cards than this on show brings the next one at once (up to `AUTO_PAGES`). */
const FEWEST_SHOWN = 8

const reasonOf = (error: Error | null): CatalogueUnavailableReason | null =>
  error === null
    ? null
    : error instanceof CatalogueUnavailable
      ? error.reason
      : 'unavailable'

/**
 * The panel's two lists for the place: what fits (grouped by the browser's status) and, once
 * asked for, what does not. Statuses follow the plan once a drag ends (`useSettledPlan`); the
 * search keeps the place as it was when the panel opened.
 */
export function useFinderResults(input: {
  ownerId: string | null
  itemId: string
  filters: CatalogueFilters
  place: PlaceLimits | null
  enabled: boolean
}) {
  const { ownerId, itemId, filters, place, enabled } = input
  const [showNotFitting, setShowNotFitting] = useState(false)

  const fitting = useCatalogueSearch({
    ownerId,
    filters,
    place,
    outside: false,
    enabled,
  })
  const outside = useCatalogueSearch({
    ownerId,
    filters,
    place,
    outside: true,
    enabled: enabled && showNotFitting && place !== null,
  })

  const pages = useMemo(
    () => fitting.data?.pages.map((page) => page.results) ?? [],
    [fitting.data],
  )
  const outsidePages = useMemo(
    () => outside.data?.pages.map((page) => page.results) ?? [],
    [outside.data],
  )
  // Statuses cost much: they follow the plan once a drag has ended, at low priority, and are
  // judged against the place's neighbourhood. Every card gets its group; a row gets its whole
  // status only when it is rendered (`statusOf`), each once per plan version (`placeJudge`).
  const plan = useSettledPlan()
  const reach = useMemo(
    () => reachFor([...pages.flat(), ...outsidePages.flat()]),
    [pages, outsidePages],
  )
  const judge = useMemo(
    () => placeJudge(plan, itemId, reach),
    [plan, itemId, reach],
  )
  const list = useMemo(() => placeList(pages, judge.fitOf), [pages, judge])
  const notFitting = useMemo(() => {
    const seen = new Set<string>()
    return [...list.notFitting, ...outsidePages.flat()].filter(
      (card) => !seen.has(card.id) && Boolean(seen.add(card.id)),
    )
  }, [list.notFitting, outsidePages])
  // The page each card came with (a "does not fit" page counts from that list's own first).
  const pageIndex = useMemo(() => {
    const pageOf = new Map<string, number>()
    const note = (lists: CatalogueCardView[][]) =>
      lists.forEach((page, at) => {
        for (const card of page)
          if (!pageOf.has(card.id)) pageOf.set(card.id, at)
      })
    note(pages)
    note(outsidePages)
    return pageOf
  }, [pages, outsidePages])
  const shownCount = list.groups.reduce((sum, g) => sum + g.cards.length, 0)

  const fittingNext = useNextPage(fitting)
  const outsideNext = useNextPage(outside)
  const askFitting = fittingNext.ask
  useEffect(() => {
    if (shownCount < FEWEST_SHOWN) askFitting('fill')
  }, [shownCount, askFitting])

  const fitsMore = fitting.hasNextPage
  const askOutside = outsideNext.ask
  /** Brings the next page of whichever list is at the end. */
  const loadMore = useCallback(
    (asked: MoreAsk) => {
      if (fitsMore) askFitting(asked)
      else if (showNotFitting) askOutside(asked)
    },
    [fitsMore, showNotFitting, askFitting, askOutside],
  )
  const hasFittingError = fitting.error !== null
  const hasOutsideError = outside.error !== null
  const retryFitting = fittingNext.retry
  const retryOutside = outsideNext.retry
  const retry = useCallback(() => {
    if (hasFittingError) retryFitting()
    if (hasOutsideError) retryOutside()
  }, [hasFittingError, hasOutsideError, retryFitting, retryOutside])

  // The key of the result on screen: it changes only when a new result has come (the old one
  // stays while the new one loads), so the list cross-fades from one to the other.
  const askedKey = JSON.stringify(
    catalogueQueryKey(ownerId, filters, place, false),
  )
  const [shownKey, setShownKey] = useState(askedKey)
  if (fitting.data && !fitting.isPlaceholderData && shownKey !== askedKey)
    setShownKey(askedKey)

  const error = reasonOf(fitting.error) ?? reasonOf(outside.error)
  return {
    limits: judge.limits,
    statusOf: judge.statusOf,
    list,
    notFitting,
    shownCount,
    shownKey,
    /** The search on screen, for the live region: it speaks when this changes. */
    searchMark: searchMark(shownKey, pages.length),
    pageOf: (card: CatalogueCardView) => pageIndex.get(card.id) ?? 0,
    /** The market the server searched. */
    market: fitting.data?.pages[0]?.market ?? null,
    isLoading: fitting.isPending && enabled,
    isRefreshing: fitting.isPlaceholderData,
    hasResult: fitting.data !== undefined,
    error,
    retry,
    showNotFitting,
    setShowNotFitting,
    loadMore,
    hasMore: fitting.hasNextPage || (showNotFitting && outside.hasNextPage),
  }
}

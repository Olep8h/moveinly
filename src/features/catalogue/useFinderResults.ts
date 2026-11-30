import { useCallback, useEffect, useMemo, useState } from 'react'
import { placeLimits } from '#/domain'
import { cardStatusOf } from './cardStatus'
import { catalogueQueryKey } from './catalogueQuery'
import { placeList } from './placeList'
import { CatalogueUnavailable } from './remote'
import { useCatalogueSearch } from './useCatalogueSearch'
import { useNextPage } from './useNextPage'
import { useSettledPlan } from './useSettledPlan'
import type { PlaceLimits, PlanDocument } from '#/domain'
import type { CardStatus } from './cardStatus'
import type { CatalogueFilters } from './catalogueQuery'
import type { MoreAsk } from './morePages'
import type { CatalogueCardView, CatalogueUnavailableReason } from './remote'

/** A page that leaves fewer cards than this on show brings the next one at once (up to `AUTO_PAGES`). */
const FEWEST_SHOWN = 8

/** Each card's status, worked out once per card and plan (each is a `fitForPlace`). */
function statusesOf(
  plan: PlanDocument,
  itemId: string,
  limits: PlaceLimits | null,
) {
  const known = new Map<string, CardStatus>()
  return (card: CatalogueCardView): CardStatus => {
    let status = known.get(card.id)
    if (status === undefined) {
      status = cardStatusOf(plan, itemId, card, limits)
      known.set(card.id, status)
    }
    return status
  }
}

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
  // Statuses cost much: they follow the plan once a drag has ended, at low priority.
  const plan = useSettledPlan()
  const limits = useMemo(() => placeLimits(plan, itemId), [plan, itemId])
  const statusOf = useMemo(
    () => statusesOf(plan, itemId, limits),
    [plan, itemId, limits],
  )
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
  const list = useMemo(() => placeList(pages, statusOf), [pages, statusOf])
  const notFitting = useMemo(() => {
    const seen = new Set<string>()
    return [
      ...list.notFitting,
      ...(outside.data?.pages.flatMap((page) => page.results) ?? []),
    ].filter((card) => !seen.has(card.id) && Boolean(seen.add(card.id)))
  }, [list.notFitting, outside.data])
  // The page each card came with (a "does not fit" page counts from that list's own first).
  const pageIndex = useMemo(() => {
    const pageOf = new Map<string, number>()
    const note = (lists: CatalogueCardView[][]) =>
      lists.forEach((page, at) => {
        for (const card of page)
          if (!pageOf.has(card.id)) pageOf.set(card.id, at)
      })
    note(pages)
    note(outside.data?.pages.map((page) => page.results) ?? [])
    return pageOf
  }, [pages, outside.data])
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
    limits,
    statusOf,
    list,
    notFitting,
    shownCount,
    shownKey,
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

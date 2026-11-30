import { useEffect, useMemo, useState } from 'react'
import { placeLimits } from '#/domain'
import { useEditor } from '#/features/editor/state/EditorStoreProvider'
import { cardStatusOf } from './cardStatus'
import { catalogueQueryKey } from './catalogueQuery'
import { placeList } from './placeList'
import { CatalogueUnavailable } from './remote'
import { useCatalogueSearch } from './useCatalogueSearch'
import type { PlaceLimits, PlanDocument } from '#/domain'
import type { CardStatus } from './cardStatus'
import type { CatalogueFilters } from './catalogueQuery'
import type { CatalogueCardView, CatalogueUnavailableReason } from './remote'

/** A page that leaves fewer cards than this on show brings the next one at once. */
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
 * asked for, what does not. Statuses follow the plan as it is now; the search keeps the place
 * as it was when the panel opened.
 */
export function useFinderResults(input: {
  ownerId: string | null
  itemId: string
  filters: CatalogueFilters
  place: PlaceLimits | null
  enabled: boolean
}) {
  const { ownerId, itemId, filters, place, enabled } = input
  const plan = useEditor((state) => state.plan)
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

  const { hasNextPage, isFetchingNextPage, fetchNextPage } = fitting
  useEffect(() => {
    if (shownCount < FEWEST_SHOWN && hasNextPage && !isFetchingNextPage)
      void fetchNextPage()
  }, [shownCount, hasNextPage, isFetchingNextPage, fetchNextPage])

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
    retry: () => {
      if (fitting.error) void fitting.refetch()
      if (outside.error) void outside.refetch()
    },
    showNotFitting,
    setShowNotFitting,
    /** Brings the next page of whichever list is at the end. */
    loadMore: () => {
      if (fitting.hasNextPage) {
        if (!fitting.isFetchingNextPage) void fitting.fetchNextPage()
      } else if (
        showNotFitting &&
        outside.hasNextPage &&
        !outside.isFetchingNextPage
      )
        void outside.fetchNextPage()
    },
    hasMore: fitting.hasNextPage || (showNotFitting && outside.hasNextPage),
  }
}

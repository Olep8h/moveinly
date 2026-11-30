import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { catalogueKindsFor } from '#/domain'
import { useSignedInState } from '#/features/account/useSignedInUser'
import { useTasteProfile } from '#/features/taste/useTasteProfile'
import { getLocale } from '#/paraglide/runtime'
import { choiceOf, kindOf, pageSortOf, searchOf } from './catalogSearch'
import {
  INITIAL_CHOICE,
  activeFilters,
  changedFilterCount,
  filtersOf,
  withoutFilter,
} from './finderChoice'
import { useCatalogPageResults } from './useCatalogPageResults'
import { useCatalogueMarket } from './useCatalogueMarket'
import { FILTER_WAIT_MS } from './useFinderChoice'
import type { CatalogSearch, CatalogueKind } from './catalogSearch'
import type { FinderChoice } from './finderChoice'
import type { HandedOffCard } from './placeOnPlan'
import type { SearchSort } from '#/server/catalogue/search'

export type CatalogView = 'signed-out' | 'loading' | 'error' | 'results'

/**
 * Everything the page `/catalog` shows: who asks, the kind, sort and filters (kept in the
 * address), the cards, and the product being put on a plan. A filter reaches the address (and
 * the search) a moment after the last change; a kind or a sort at once, as a new history entry.
 */
export function useCatalogPage(search: CatalogSearch) {
  const navigate = useNavigate()
  const session = useSignedInState()
  const ownerId = session.user?.id ?? null
  const taste = useTasteProfile(ownerId)
  const hasProfile = taste.taste !== null
  const market = useCatalogueMarket(ownerId)
  const kind = kindOf(search)
  const asked = useMemo(() => choiceOf(search), [search])
  // A filter being changed, not yet in the address.
  const [draft, setDraft] = useState<FinderChoice | null>(null)
  const choice = draft ?? asked
  const sort = pageSortOf(search.sort, hasProfile)

  const go = (next: CatalogSearch, replace: boolean) =>
    navigate({ to: '/catalog', search: next, replace })

  useEffect(() => {
    if (draft === null) return
    const timer = setTimeout(() => {
      void navigate({
        to: '/catalog',
        search: searchOf(kind, draft),
        replace: true,
      }).then(() => setDraft((now) => (now === draft ? null : now)))
    }, FILTER_WAIT_MS)
    return () => clearTimeout(timer)
  }, [draft, kind, navigate])

  const kinds = useMemo(() => catalogueKindsFor(kind), [kind])
  const filters = useMemo(
    () => filtersOf(asked, kinds, sort),
    [asked, kinds, sort],
  )
  const results = useCatalogPageResults({
    ownerId,
    filters,
    // The default sort depends on the profile: no search before it is known.
    enabled: ownerId !== null && !taste.isPending,
  })
  const here = useRouterState({ select: (state) => state.location.href })
  const [isFilterMenuOpen, setFilterMenuOpen] = useState(false)
  const [showAllKinds, setShowAllKinds] = useState(false)
  const [placing, setPlacing] = useState<HandedOffCard | null>(null)

  const shownMarket = market.market ?? results.market
  const currency = shownMarket === 'sk' ? 'EUR' : 'CZK'
  const view: CatalogView =
    session.isPending || (ownerId !== null && taste.isPending)
      ? 'loading'
      : ownerId === null
        ? 'signed-out'
        : results.error !== null && !results.hasResult
          ? 'error'
          : results.hasResult
            ? 'results'
            : 'loading'

  return {
    view,
    here,
    isSignedIn: ownerId !== null,
    hasProfile,
    kind,
    chooseKind: (next: CatalogueKind) => {
      setDraft(null)
      void go(searchOf(next, choice), false)
    },
    showAllKinds,
    toggleAllKinds: () => setShowAllKinds((isShown) => !isShown),
    sort,
    setSort: (next: SearchSort) => {
      setDraft(null)
      void go(searchOf(kind, { ...choice, sort: next }), false)
    },
    choice,
    changeChoice: (patch: Partial<FinderChoice>) =>
      setDraft({ ...choice, ...patch }),
    chips: activeFilters(choice, currency, getLocale()),
    changedFilters: changedFilterCount(choice),
    removeFilter: (chipId: string) => setDraft(withoutFilter(choice, chipId)),
    clearFilters: () => setDraft({ ...INITIAL_CHOICE, sort: choice.sort }),
    isFilterMenuOpen,
    toggleFilterMenu: () => setFilterMenuOpen((isOpen) => !isOpen),
    currency,
    market: shownMarket,
    chooseMarket: market.choose,
    results,
    /** The product the "Put on a plan" dialog is open for; null when it is closed. */
    placing,
    putOnPlan: (card: HandedOffCard) => setPlacing(card),
    closePlacing: () => setPlacing(null),
  }
}

export type CatalogPageState = ReturnType<typeof useCatalogPage>

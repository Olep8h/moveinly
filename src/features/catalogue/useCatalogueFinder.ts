import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouterState } from '@tanstack/react-router'
import { catalogueKindsFor, placeLimits } from '#/domain'
import { useSignedInState } from '#/features/account/useSignedInUser'
import {
  useEditor,
  useEditorStore,
} from '#/features/editor/state/EditorStoreProvider'
import { useTasteProfile } from '#/features/taste/useTasteProfile'
import { getLocale } from '#/paraglide/runtime'
import { defaultSort } from './catalogueQuery'
import type { CatalogueMarket } from './catalogueQuery'
import { activeFilters, changedFilterCount, filtersOf } from './finderChoice'
import { useCatalogueMarket } from './useCatalogueMarket'
import { useFinderChoice } from './useFinderChoice'
import { useFinderResults } from './useFinderResults'
import type { CatalogueCardView } from './remote'

export type FinderView = 'signed-out' | 'loading' | 'error' | 'results'

/**
 * Everything "Find in catalogue" shows for one stand-in: who asks, the sort and filters, the
 * place, the results with their statuses, and what a row may do.
 */
export function useCatalogueFinder(itemId: string) {
  const store = useEditorStore()
  const item = useEditor((state) =>
    state.plan.items.find((entry) => entry.id === itemId),
  )
  const session = useSignedInState()
  const ownerId = session.user?.id ?? null
  const taste = useTasteProfile(ownerId)
  const hasProfile = taste.taste !== null
  const market = useCatalogueMarket(ownerId)
  const choice = useFinderChoice()
  const kind = item?.kind
  const kinds = useMemo(
    () => (kind === undefined ? [] : catalogueKindsFor(kind)),
    [kind],
  )
  // The search keeps the place as it was when the panel opened (one per open panel).
  const [place] = useState(() => placeLimits(store.getState().plan, itemId))
  const askedSort = choice.asked.sort ?? defaultSort('panel', hasProfile)
  const filters = useMemo(
    () => filtersOf(choice.asked, kinds, askedSort),
    [choice.asked, kinds, askedSort],
  )
  const results = useFinderResults({
    ownerId,
    itemId,
    filters,
    place,
    // The default sort depends on the profile: no search before it is known.
    enabled: ownerId !== null && !taste.isPending,
  })
  const here = useRouterState({ select: (state) => state.location.href })
  const [markedId, setMarkedId] = useState<string | null>(null)
  const [isFilterMenuOpen, setFilterMenuOpen] = useState(false)
  // Opened by a key or a button: the focus moves into the panel.
  const panelRef = useRef<HTMLElement>(null)
  useEffect(() => panelRef.current?.focus({ preventScroll: true }), [])

  const shownMarket: CatalogueMarket | null = market.market ?? results.market
  const currency = shownMarket === 'sk' ? 'EUR' : 'CZK'
  const view: FinderView =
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
    item,
    view,
    here,
    isSignedIn: ownerId !== null,
    hasProfile,
    sort: choice.choice.sort ?? defaultSort('panel', hasProfile),
    setSort: choice.setSort,
    choice: choice.choice,
    changeChoice: choice.change,
    chips: activeFilters(choice.choice, currency, getLocale()),
    changedFilters: changedFilterCount(choice.choice),
    removeFilter: choice.remove,
    clearFilters: choice.clear,
    currency,
    market: shownMarket,
    chooseMarket: market.choose,
    results,
    panelRef,
    isFilterMenuOpen,
    toggleFilterMenu: () => setFilterMenuOpen((isOpen) => !isOpen),
    markedId,
    /** A tap on a row: marks it (and, with Task 5, shows its ghost); it never chooses. */
    mark: (card: CatalogueCardView) => setMarkedId(card.id),
    // TODO(Task 5): show the product's ghost on the plan (`showCatalogueGhost`).
    hover: (_card: CatalogueCardView | null) => {},
    // TODO(Task 5): choose the product (`chooseCatalogueProduct`), fly, close the panel.
    choose: (_card: CatalogueCardView) => {},
  }
}

export type CatalogueFinderState = ReturnType<typeof useCatalogueFinder>

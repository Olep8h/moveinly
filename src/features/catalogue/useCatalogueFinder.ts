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
import { marketCurrency } from './marketLine'
import { returnAddress } from './returnAddress'
import { useCatalogueMarket } from './useCatalogueMarket'
import { useFinderChoice } from './useFinderChoice'
import { useFinderPicking } from './useFinderPicking'
import { useFinderProductStep } from './useFinderProductStep'
import { useFinderResults } from './useFinderResults'
import type { ChoiceFlightPlan } from './choiceFlight'

export type FinderView =
  | 'signed-out'
  /** Who is signed in could not be checked (no account remembered): not "signed out". */
  | 'session-unknown'
  | 'loading'
  | 'error'
  | 'results'

/**
 * Everything "Find in catalogue" shows for one stand-in: who asks, the sort and filters, the
 * place, the results with their statuses, and what a row may do. `onChosen` is called once a
 * product is chosen, with its flight (null under reduced motion).
 */
export function useCatalogueFinder(
  itemId: string,
  onChosen: (flight: ChoiceFlightPlan | null) => void,
) {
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
  // The stand-in's kind decides its own filter (seats at a table...); statuses do not change.
  const filterKind = kind ?? ''
  const kinds = useMemo(
    () => (kind === undefined ? [] : catalogueKindsFor(kind)),
    [kind],
  )
  // The search keeps the place as it was when the panel opened (one per open panel).
  const [place] = useState(() => placeLimits(store.getState().plan, itemId))
  const askedSort = choice.asked.sort ?? defaultSort('panel', hasProfile)
  const filters = useMemo(
    () => filtersOf(choice.asked, kinds, askedSort, filterKind),
    [choice.asked, kinds, askedSort, filterKind],
  )
  const results = useFinderResults({
    ownerId,
    itemId,
    filters,
    place,
    // The default sort depends on the profile: no search before it is known.
    enabled: ownerId !== null && !taste.isPending,
  })
  // The way back here (sign-in, the country): the list, without the product view.
  const here = returnAddress(
    useRouterState({ select: (state) => state.location.href }),
  )
  const [isFilterMenuOpen, setFilterMenuOpen] = useState(false)
  // Opened by a key or a button: the focus moves into the panel.
  const panelRef = useRef<HTMLElement>(null)
  useEffect(() => panelRef.current?.focus({ preventScroll: true }), [])
  const picking = useFinderPicking(itemId, panelRef, onChosen)
  const step = useFinderProductStep(panelRef, picking.hover)

  // The account's choice, else the market the server searched, else the visitor's.
  const shownMarket: CatalogueMarket | null =
    market.market ?? results.market ?? market.visitorMarket
  const currency = marketCurrency(shownMarket ?? 'cz')
  const view: FinderView =
    session.isPending || (ownerId !== null && taste.isPending)
      ? 'loading'
      : ownerId === null
        ? session.isUnknown
          ? 'session-unknown'
          : 'signed-out'
        : results.error !== null && !results.hasResult
          ? 'error'
          : results.hasResult
            ? 'results'
            : 'loading'

  return {
    item,
    view,
    ownerId,
    here,
    isSignedIn: ownerId !== null,
    hasProfile,
    /** "Take the quiz" only to someone surely without a profile: not when it could not be read. */
    offersQuiz: !hasProfile && !taste.isPending && taste.error === null,
    sort: choice.choice.sort ?? defaultSort('panel', hasProfile),
    setSort: choice.setSort,
    choice: choice.choice,
    changeChoice: choice.change,
    chips: activeFilters(choice.choice, currency, getLocale(), filterKind),
    changedFilters: changedFilterCount(choice.choice, filterKind),
    filterKind,
    removeFilter: choice.remove,
    clearFilters: choice.clear,
    currency,
    market: shownMarket,
    results,
    panelRef,
    isFilterMenuOpen,
    toggleFilterMenu: () => setFilterMenuOpen((isOpen) => !isOpen),
    /** The product the view shows (a row's, or a variant of it); null when the list is shown. */
    openedId: step.openedId,
    /** A click or Enter on a row: the product view; it never chooses. */
    open: step.open,
    /** Back to the list; the focus goes to the row the view was opened from. */
    closeView: step.close,
    showVariant: step.showVariant,
    /** The pointer or the focus is on a row (or on none): its ghost, unless the view is open. */
    hover: step.hoverRow,
    /** The product the view shows: its ghost. */
    showGhost: picking.hover,
    /** Chooses the product for the stand-in, as one undo step. */
    choose: picking.choose,
  }
}

export type CatalogueFinderState = ReturnType<typeof useCatalogueFinder>

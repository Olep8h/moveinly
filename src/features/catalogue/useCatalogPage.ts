import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { catalogueKindsFor } from '#/domain'
import { useSignedInState } from '#/features/account/useSignedInUser'
import { useTasteProfile } from '#/features/taste/useTasteProfile'
import {
  choiceOf,
  kindOf,
  pageSortOf,
  searchOf,
  withProduct,
} from './catalogSearch'
import { INITIAL_CHOICE, changedFilterCount, filtersOf } from './finderChoice'
import { useCatalogPageResults } from './useCatalogPageResults'
import { marketCurrency } from './marketLine'
import { returnAddress } from './returnAddress'
import { useCatalogueMarket } from './useCatalogueMarket'
import { FILTER_WAIT_MS } from './useFinderChoice'
import { useKindGroups } from './useKindGroups'
import { useProductSheet } from './useProductSheet'
import type { CatalogSearch, CatalogueKind } from './catalogSearch'
import type { FinderChoice } from './finderChoice'
import type { HandedOffCard } from './placeOnPlan'
import type { SearchSort } from '#/server/catalogue/search'

export type CatalogView =
  | 'signed-out'
  /** Who is signed in could not be checked (no account remembered): not "signed out". */
  | 'session-unknown'
  | 'loading'
  | 'error'
  | 'results'

/**
 * Everything the page `/catalog` shows (layout B): who asks, the kind, sort and filters (kept in
 * the address), the rows, the product sheet and the product being put on a plan. A filter
 * reaches the address (and the search) a moment after the last change; a kind or a sort at
 * once, as a new history entry.
 */
export function useCatalogPage(search: CatalogSearch) {
  const navigate = useNavigate()
  const session = useSignedInState()
  const ownerId = session.user?.id ?? null
  const taste = useTasteProfile(ownerId)
  const hasProfile = taste.taste !== null
  const market = useCatalogueMarket(ownerId)
  const kind = kindOf(search)
  const kindGroups = useKindGroups(kind)
  const asked = useMemo(() => choiceOf(search), [search])
  // A filter being changed, not yet in the address.
  const [draft, setDraft] = useState<FinderChoice | null>(null)
  const choice = draft ?? asked
  const sort = pageSortOf(search.sort, hasProfile)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const sheet = useProductSheet(search, headingRef)

  useEffect(() => {
    if (draft === null) return
    const timer = setTimeout(() => {
      void navigate({
        to: '/catalog',
        // The product sheet, if one is open, stays.
        search: (before: CatalogSearch) =>
          withProduct(searchOf(kind, draft), before.product),
        replace: true,
      }).then(() => setDraft((now) => (now === draft ? null : now)))
    }, FILTER_WAIT_MS)
    return () => clearTimeout(timer)
  }, [draft, kind, navigate])

  const kinds = useMemo(() => catalogueKindsFor(kind), [kind])
  const filters = useMemo(
    () => filtersOf(asked, kinds, sort, kind),
    [asked, kinds, sort, kind],
  )
  const results = useCatalogPageResults({
    ownerId,
    filters,
    // The default sort depends on the profile: no search before it is known.
    enabled: ownerId !== null && !taste.isPending,
  })
  // The way back here (sign-in, the country): the list, without the product view.
  const here = returnAddress(
    useRouterState({ select: (state) => state.location.href }),
  )
  const [isFiltersSheetOpen, setFiltersSheetOpen] = useState(false)
  const [placing, setPlacing] = useState<HandedOffCard | null>(null)

  // The account's choice, else the market the server searched, else the visitor's.
  const shownMarket = market.market ?? results.market ?? market.visitorMarket
  const currency = marketCurrency(shownMarket ?? 'cz')
  const view: CatalogView =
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
    view,
    here,
    ownerId,
    isSignedIn: ownerId !== null,
    hasProfile,
    /** "Take the quiz" only to someone surely without a profile: not when it could not be read. */
    offersQuiz: !hasProfile && !taste.isPending && taste.error === null,
    kind,
    /** The address of another kind, with the same sort and filters (`KindList`'s links). */
    searchFor: (next: CatalogueKind): CatalogSearch => searchOf(next, choice),
    /** The room groups of the kinds list that are open (the sidebar and the sheet share them). */
    openKindGroups: kindGroups.openGroups,
    toggleKindGroup: kindGroups.toggleGroup,
    sort,
    setSort: (next: SearchSort) => {
      setDraft(null)
      void navigate({
        to: '/catalog',
        search: searchOf(kind, { ...choice, sort: next }),
      })
    },
    choice,
    changeChoice: (patch: Partial<FinderChoice>) =>
      setDraft({ ...choice, ...patch }),
    changedFilters: changedFilterCount(choice, kind),
    clearFilters: () => setDraft({ ...INITIAL_CHOICE, sort: choice.sort }),
    isFiltersSheetOpen,
    setFiltersSheetOpen,
    currency,
    market: shownMarket,
    results,
    headingRef,
    /** The product whose sheet is open (`?product=`). */
    productId: sheet.productId,
    openProduct: sheet.openProduct,
    closeProduct: sheet.closeProduct,
    showVariant: sheet.showVariant,
    /** The product the "Put on a plan" dialog is open for; null when it is closed. */
    placing,
    putOnPlan: (card: HandedOffCard) => setPlacing(card),
    closePlacing: () => setPlacing(null),
  }
}

export type CatalogPageState = ReturnType<typeof useCatalogPage>

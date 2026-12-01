import { useId } from 'react'
import { m } from '#/paraglide/messages'
import { FilterMenu } from './FilterMenu'
import { KindList } from './KindList'
import { MarketLine } from './MarketLine'
import type { CatalogPageState } from '../useCatalogPage'

/**
 * The page's sidebar (mockup B): the kinds by room, then the filters, always open, and whose
 * prices they are (the country is changed on the account page). Signed out, only the kinds.
 */
export function CatalogSidebar(props: {
  page: CatalogPageState
  /** A kind was chosen (the narrow screen's sheet closes). */
  onChooseKind?: () => void
}) {
  const { page } = props
  const filtersId = useId()
  const headingId = useId()
  return (
    <div className="flex flex-col gap-6">
      <KindList
        kind={page.kind}
        searchFor={page.searchFor}
        openGroups={page.openKindGroups}
        onToggleGroup={page.toggleKindGroup}
        hasFilters={page.isSignedIn}
        onChoose={props.onChooseKind}
      />
      {page.isSignedIn && (
        <>
          <section aria-labelledby={headingId} className="flex flex-col gap-2">
            <h2 id={headingId} className="text-sm font-semibold">
              {m.catalog_filters_heading()}
            </h2>
            <FilterMenu
              id={filtersId}
              choice={page.choice}
              currency={page.currency}
              kind={page.kind}
              onChange={page.changeChoice}
              className="border-0 p-0"
            />
          </section>
          <MarketLine market={page.market} next={page.here} />
        </>
      )}
    </div>
  )
}

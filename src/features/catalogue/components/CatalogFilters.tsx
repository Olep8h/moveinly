import { useId } from 'react'
import { SlidersHorizontal } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import { PAGE_SORTS } from '../catalogSearch'
import { ActiveFilterChips } from './ActiveFilterChips'
import { FilterMenu } from './FilterMenu'
import { SortTabs } from './SortTabs'
import type { CatalogPageState } from '../useCatalogPage'

/** The page's filters (behind one button, then as chips) and its sorts, without "Best fit". */
export function CatalogFilters({ page }: { page: CatalogPageState }) {
  const filtersId = useId()
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="outline"
          size="sm"
          className="rounded-full"
          aria-expanded={page.isFilterMenuOpen}
          aria-controls={filtersId}
          onClick={page.toggleFilterMenu}
        >
          <SlidersHorizontal />
          {page.changedFilters > 0
            ? m.catalogue_filters_count({ count: page.changedFilters })
            : m.catalogue_filters()}
        </Button>
        <ActiveFilterChips chips={page.chips} onRemove={page.removeFilter} />
        <div className="ml-auto">
          <SortTabs
            sort={page.sort}
            hasProfile={page.hasProfile}
            onSort={page.setSort}
            sorts={PAGE_SORTS}
          />
        </div>
      </div>
      {page.isFilterMenuOpen && (
        <div className="bg-card max-w-xl rounded-xl">
          <FilterMenu
            id={filtersId}
            choice={page.choice}
            currency={page.currency}
            onChange={page.changeChoice}
          />
        </div>
      )}
    </div>
  )
}

import { PAGE_SORTS } from '../catalogSearch'
import { kindLabel } from '../kindGroups'
import { SortNote } from './SortNote'
import { SortTabs } from './SortTabs'
import type { CatalogPageState } from '../useCatalogPage'

/** The kind as the page's heading, the sorts beside it and what the sort means under them. */
export function CatalogHeading({ page }: { page: CatalogPageState }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
      <h1
        ref={page.headingRef}
        tabIndex={-1}
        className="text-2xl font-semibold tracking-tight outline-none"
      >
        {kindLabel(page.kind)}
      </h1>
      {page.isSignedIn && (
        <div className="flex flex-col items-start gap-1 sm:items-end">
          <SortTabs
            sort={page.sort}
            hasProfile={page.hasProfile}
            onSort={page.setSort}
            sorts={PAGE_SORTS}
          />
          <SortNote sort={page.sort} />
        </div>
      )}
    </div>
  )
}

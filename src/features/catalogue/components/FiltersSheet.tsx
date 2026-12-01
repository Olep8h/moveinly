import { SlidersHorizontal } from 'lucide-react'
import { Button } from '#/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from '#/components/ui/sheet'
import { m } from '#/paraglide/messages'
import { CatalogSidebar } from './CatalogSidebar'
import type { CatalogPageState } from '../useCatalogPage'

/**
 * Under 1024 px the sidebar is a sheet from the left behind "Kinds and filters": the focus stays
 * inside, Escape closes it, and the focus is back on the button.
 */
export function FiltersSheet({ page }: { page: CatalogPageState }) {
  return (
    <Sheet
      open={page.isFiltersSheetOpen}
      onOpenChange={page.setFiltersSheetOpen}
    >
      <SheetTrigger asChild>
        <Button variant="outline" size="sm" className="self-start lg:hidden">
          <SlidersHorizontal aria-hidden="true" />
          {m.catalog_kinds_and_filters()}
          {page.changedFilters > 0 && (
            <span className="text-primary tabular-nums">
              · {page.changedFilters}
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent
        side="left"
        closeLabel={m.catalogue_close()}
        aria-describedby={undefined}
        className="w-[min(20rem,100vw)] px-5 pt-5 pb-8"
      >
        <SheetTitle>{m.catalog_kinds_and_filters()}</SheetTitle>
        <CatalogSidebar
          page={page}
          onChooseKind={() => page.setFiltersSheetOpen(false)}
        />
      </SheetContent>
    </Sheet>
  )
}

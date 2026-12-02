import { PackageSearch } from 'lucide-react'
import { EmptyState } from '#/components/states/EmptyState'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'

/** No product fits (or none with these filters): say so, and offer to clear the filters. */
export function NothingFound(props: {
  hasFilters: boolean
  onClear: () => void
  /** Said when there are no filters to clear; the panel's sentence when absent. */
  emptyText?: string
}) {
  return (
    <EmptyState
      icon={PackageSearch}
      text={
        props.hasFilters
          ? m.catalogue_nothing_found()
          : (props.emptyText ?? m.catalogue_nothing_fits())
      }
      action={
        props.hasFilters && (
          <Button variant="secondary" size="sm" onClick={props.onClear}>
            {m.catalogue_clear_filters()}
          </Button>
        )
      }
    />
  )
}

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
    <div className="mx-2 my-3 flex flex-col items-start gap-2">
      <p className="text-muted-foreground text-sm">
        {props.hasFilters
          ? m.catalogue_nothing_found()
          : (props.emptyText ?? m.catalogue_nothing_fits())}
      </p>
      {props.hasFilters && (
        <Button variant="secondary" size="sm" onClick={props.onClear}>
          {m.catalogue_clear_filters()}
        </Button>
      )}
    </div>
  )
}

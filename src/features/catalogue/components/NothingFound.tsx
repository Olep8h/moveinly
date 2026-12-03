import { PackageSearch } from 'lucide-react'
import { EmptyState } from '#/components/states/EmptyState'
import { Button } from '#/components/ui/button'
import { TellUsLink } from '#/features/feedback/components/TellUsLink'
import { m } from '#/paraglide/messages'
import type { Topic } from '#/server/feedback/schema'

/**
 * No product fits (or none with these filters): say so, offer to clear the filters, and to tell
 * us what is missing (the feedback form with a topic by what was searched: "kind" for filters).
 */
export function NothingFound(props: {
  hasFilters: boolean
  onClear: () => void
  /** Said when there are no filters to clear; the panel's sentence when absent. */
  emptyText?: string
  /** The feedback topic when there are no filters: "country" when the market has none of the kind. */
  topicWithoutFilters?: Topic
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
        <div className="flex flex-wrap items-center justify-center gap-3">
          {props.hasFilters && (
            <Button variant="secondary" size="sm" onClick={props.onClear}>
              {m.catalogue_clear_filters()}
            </Button>
          )}
          <TellUsLink
            topic={
              props.hasFilters ? 'kind' : (props.topicWithoutFilters ?? 'kind')
            }
          />
        </div>
      }
    />
  )
}

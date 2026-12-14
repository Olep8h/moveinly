import { useId } from 'react'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { SearchSort } from '#/server/catalogue/search'

const SORTS: ReadonlyArray<{ sort: SearchSort; label: () => string }> = [
  { sort: 'fit', label: m.catalogue_sort_fit },
  { sort: 'taste', label: m.catalogue_sort_taste },
  { sort: 'price-asc', label: m.catalogue_sort_price_asc },
  { sort: 'price-desc', label: m.catalogue_sort_price_desc },
]

/**
 * The sorts (all of them in the panel; the page has no "Best fit"). "By taste" needs a taste
 * profile: without one it is off and says why.
 */
export function SortTabs(props: {
  sort: SearchSort
  hasProfile: boolean
  onSort: (sort: SearchSort) => void
  /** The sorts offered; all when absent. */
  sorts?: readonly SearchSort[]
  /** One row that scrolls sideways when narrow (the finder panel; finding 17 of the mobile audit). */
  oneRow?: boolean
}) {
  const hintId = useId()
  return (
    <div
      role="group"
      aria-label={m.catalogue_sort_label()}
      className={cn(
        'flex gap-1 text-sm',
        props.oneRow ? '-mx-1 overflow-x-auto px-1 py-0.5' : 'flex-wrap',
      )}
    >
      {SORTS.filter(
        ({ sort }) => props.sorts === undefined || props.sorts.includes(sort),
      ).map(({ sort, label }) => {
        const isOff = sort === 'taste' && !props.hasProfile
        const isOn = sort === props.sort
        return (
          <button
            key={sort}
            type="button"
            aria-pressed={isOn}
            aria-disabled={isOff || undefined}
            aria-describedby={isOff ? hintId : undefined}
            title={isOff ? m.catalogue_sort_taste_hint() : undefined}
            onClick={() => {
              if (!isOff && !isOn) props.onSort(sort)
            }}
            className={cn(
              'focus-visible:ring-ring shrink-0 rounded-lg px-2.5 py-1.5 whitespace-nowrap outline-none focus-visible:ring-2',
              isOn
                ? 'bg-secondary text-primary font-medium'
                : 'hover:bg-accent',
              isOff && 'text-muted-foreground hover:bg-transparent',
            )}
          >
            {label()}
          </button>
        )
      })}
      {!props.hasProfile && (
        <span id={hintId} className="sr-only">
          {m.catalogue_sort_taste_hint()}
        </span>
      )}
    </div>
  )
}

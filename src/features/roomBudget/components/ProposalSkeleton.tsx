import { LoadingState } from '#/components/states/LoadingState'
import { Skeleton } from '#/components/states/Skeleton'
import { m } from '#/paraglide/messages'

/** Rows in the shape of `ProposalRow` (a 56 px photo, three lines, the price) while the places load. */
export function ProposalSkeleton({ rows }: { rows: number }) {
  return (
    <LoadingState
      label={m.catalogue_loading()}
      className="flex flex-col px-3 pt-3"
    >
      {Array.from({ length: Math.max(1, rows) }, (_, row) => (
        <div
          key={row}
          data-testid="skeleton-row"
          className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] gap-3 p-2"
        >
          <Skeleton className="aspect-square rounded-lg" />
          <div className="flex flex-col gap-2 pt-0.5">
            <Skeleton className="h-3 w-1/2 rounded" />
            <Skeleton className="h-3.5 w-3/4 rounded" />
            <Skeleton className="h-3 w-1/3 rounded" />
          </div>
          <Skeleton className="h-4 w-16 rounded" />
        </div>
      ))}
    </LoadingState>
  )
}

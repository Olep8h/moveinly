import { LoadingState } from '#/components/states/LoadingState'
import { Skeleton } from '#/components/states/Skeleton'
import { m } from '#/paraglide/messages'

/** The funnel's place while it comes: a header and a few week rows. */
export function FunnelSkeleton() {
  return (
    <LoadingState
      label={m.admin_funnel_loading()}
      className="bg-card flex flex-col gap-3 rounded-xl border p-4"
    >
      <Skeleton className="h-4 w-full rounded" />
      {[0, 1, 2, 3].map((index) => (
        <Skeleton key={index} className="h-4 w-full rounded" />
      ))}
    </LoadingState>
  )
}

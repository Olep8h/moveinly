import { LoadingState } from '#/components/states/LoadingState'
import { Skeleton } from '#/components/states/Skeleton'
import { m } from '#/paraglide/messages'

/** The log's place while the attempts come: a few rows of an attempt's shape. */
export function AiAttemptsSkeleton() {
  return (
    <LoadingState
      label={m.admin_attempts_loading()}
      className="bg-card flex flex-col rounded-xl border"
    >
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="flex flex-col gap-2 border-b px-4 py-4 last:border-b-0 md:flex-row md:gap-6"
        >
          <Skeleton className="h-4 w-20 rounded" />
          <Skeleton className="h-4 w-40 rounded" />
          <Skeleton className="h-4 w-16 rounded-full" />
          <Skeleton className="h-4 w-full max-w-sm flex-1 rounded" />
          <Skeleton className="h-4 w-16 rounded" />
        </div>
      ))}
    </LoadingState>
  )
}

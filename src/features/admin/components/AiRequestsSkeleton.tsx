import { LoadingState } from '#/components/states/LoadingState'
import { Skeleton } from '#/components/states/Skeleton'
import { m } from '#/paraglide/messages'

/** The list's place while the requests come: a few rows of a request's shape. */
export function AiRequestsSkeleton() {
  return (
    <LoadingState
      label={m.admin_ai_list_loading()}
      className="bg-card flex flex-col rounded-xl border"
    >
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="flex flex-col gap-2 border-b px-4 py-4 last:border-b-0 md:flex-row md:gap-6"
        >
          <Skeleton className="h-4 w-20 rounded" />
          <Skeleton className="h-4 w-40 rounded" />
          <Skeleton className="h-4 w-full max-w-sm flex-1 rounded" />
          <Skeleton className="h-4 w-16 rounded-full" />
          <Skeleton className="h-8 w-40 rounded-md" />
        </div>
      ))}
    </LoadingState>
  )
}

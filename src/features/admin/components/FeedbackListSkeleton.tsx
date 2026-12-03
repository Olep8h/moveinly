import { LoadingState } from '#/components/states/LoadingState'
import { Skeleton } from '#/components/states/Skeleton'
import { m } from '#/paraglide/messages'

/** The list's place while its messages come: a few rows of a message's shape. */
export function FeedbackListSkeleton() {
  return (
    <LoadingState
      label={m.admin_list_loading()}
      className="bg-card flex flex-col rounded-xl border"
    >
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="flex flex-col gap-2 border-b px-4 py-4 last:border-b-0 md:flex-row md:gap-6"
        >
          <Skeleton className="h-4 w-20 rounded" />
          <Skeleton className="h-4 w-16 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-full max-w-md rounded" />
            <Skeleton className="h-3 w-2/3 max-w-sm rounded" />
          </div>
          <Skeleton className="h-8 w-24 rounded-md" />
        </div>
      ))}
    </LoadingState>
  )
}

import { LoadingState } from '#/components/states/LoadingState'
import { Skeleton } from '#/components/states/Skeleton'
import { m } from '#/paraglide/messages'

/** The form on its way (its code, or who is signed in): five topic cards and the fields' shape. */
export function FeedbackFormSkeleton() {
  return (
    <LoadingState label={m.feedback_loading()} className="flex flex-col gap-5">
      <Skeleton className="h-4 w-40 rounded" />
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:grid-cols-3">
        {[0, 1, 2, 3, 4].map((index) => (
          <Skeleton key={index} className="h-16 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-32 rounded-md" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Skeleton className="h-[72px] rounded-md" />
        <Skeleton className="h-10 self-end rounded-md" />
      </div>
    </LoadingState>
  )
}

import { LoadingState } from '#/components/states/LoadingState'
import { Skeleton } from '#/components/states/Skeleton'
import { m } from '#/paraglide/messages'

/** The quiz's card in its own shape (a heading, two lines, a button) while the profile is asked. */
export function StyleSkeleton() {
  return (
    <LoadingState label={m.style_loading()}>
      <div className="bg-card flex flex-col items-start gap-4 rounded-xl border p-6">
        <Skeleton className="h-5 w-48 rounded" />
        <div className="flex w-full flex-col gap-2">
          <Skeleton className="h-4 w-full rounded" />
          <Skeleton className="h-4 w-3/4 rounded" />
        </div>
        <Skeleton className="h-9 w-32 rounded-lg" />
      </div>
    </LoadingState>
  )
}

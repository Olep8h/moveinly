import { LoadingState } from '#/components/states/LoadingState'
import { Skeleton } from '#/components/states/Skeleton'
import { m } from '#/paraglide/messages'

/** The account's fields in their own shape (a label over a field, then a button) while it is asked who is signed in. */
export function AccountSkeleton() {
  return (
    <LoadingState label={m.account_loading()}>
      <div className="flex flex-col gap-4">
        {[0, 1].map((field) => (
          <div key={field} className="flex flex-col gap-2">
            <Skeleton className="h-3.5 w-20 rounded" />
            <Skeleton className="h-9 w-full rounded-lg" />
          </div>
        ))}
        <Skeleton className="mt-2 h-9 w-28 rounded-lg" />
      </div>
    </LoadingState>
  )
}

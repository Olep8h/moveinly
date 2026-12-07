import { LoadingState } from '#/components/states/LoadingState'
import { Skeleton } from '#/components/states/Skeleton'
import { m } from '#/paraglide/messages'

/** The section's place while the access is asked for: a line and a button. */
export function AiAccessSkeleton() {
  return (
    <LoadingState label={m.ai_access_loading()} className="flex flex-col gap-2">
      <Skeleton className="h-4 w-64 max-w-full rounded" />
      <Skeleton className="h-8 w-36 rounded-md" />
    </LoadingState>
  )
}

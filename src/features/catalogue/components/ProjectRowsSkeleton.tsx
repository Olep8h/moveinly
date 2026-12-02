import { LoadingState } from '#/components/states/LoadingState'
import { Skeleton } from '#/components/states/Skeleton'
import { m } from '#/paraglide/messages'

/** The project picker's rows in their own shape (a name, a date) while the account's projects come. */
export function ProjectRowsSkeleton() {
  return (
    <LoadingState label={m.projects_loading_list()}>
      <ul className="-mx-2 flex flex-col">
        {[0, 1, 2].map((row) => (
          <li key={row} className="flex items-center gap-3 px-2 py-2.5">
            <Skeleton className="h-4 flex-1 rounded" />
            <Skeleton className="h-3 w-16 rounded" />
          </li>
        ))}
      </ul>
    </LoadingState>
  )
}

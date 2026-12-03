import { LoadingState } from '#/components/states/LoadingState'
import { Skeleton } from '#/components/states/Skeleton'
import { m } from '#/paraglide/messages'

/** Project cards in their own grid and shape (a plan picture, a name, two lines) while the list comes. */
export function ProjectCardsSkeleton() {
  return (
    <LoadingState label={m.projects_loading_list()}>
      <ul className="grid gap-4 @lg:grid-cols-2 @3xl:grid-cols-3">
        {[0, 1, 2].map((card) => (
          <li
            key={card}
            className="bg-card flex flex-col overflow-hidden rounded-xl border"
          >
            {/* Rounded like the card's inside (12 px less its 1 px border): its own clip. */}
            <Skeleton className="aspect-[4/3] rounded-t-[11px] rounded-b-none border-b" />
            <div className="flex flex-col gap-2 p-4">
              <Skeleton className="h-5 w-2/3 rounded" />
              <Skeleton className="h-4 w-1/3 rounded" />
              <Skeleton className="mt-2 h-3 w-1/2 rounded" />
            </div>
          </li>
        ))}
      </ul>
    </LoadingState>
  )
}

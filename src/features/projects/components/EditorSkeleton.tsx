import { LoadingMark } from '#/components/states/LoadingMark'
import { LoadingState } from '#/components/states/LoadingState'
import { Skeleton } from '#/components/states/Skeleton'
import { m } from '#/paraglide/messages'

/**
 * The editor in its own layout (the header, the toolbar over the plan, the panel on the right)
 * while the project to open is found and read; the brand's symbol where the plan will be (H4).
 */
export function EditorSkeleton() {
  return (
    <LoadingState
      label={m.projects_loading_project()}
      className="flex h-dvh flex-col"
    >
      <div className="bg-card flex h-12 shrink-0 items-center gap-3 border-b px-4">
        <Skeleton className="size-6 rounded" />
        <Skeleton className="h-4 w-40 rounded" />
        <Skeleton className="mx-auto h-7 w-36 rounded-lg" />
        <Skeleton className="h-4 w-20 rounded" />
      </div>
      <div className="relative min-h-0 flex-1">
        <LoadingMark />
        <div className="bg-card absolute top-4 left-4 flex gap-1 rounded-xl border p-1">
          {[0, 1, 2, 3, 4, 5].map((tool) => (
            <Skeleton key={tool} className="size-8 rounded-lg" />
          ))}
        </div>
        <div className="absolute top-4 right-4 hidden w-64 flex-col gap-2 lg:flex">
          {[0, 1].map((panel) => (
            <div
              key={panel}
              className="bg-card flex flex-col gap-2 rounded-xl border p-3"
            >
              <Skeleton className="h-4 w-1/2 rounded" />
              <Skeleton className="h-3 w-full rounded" />
              <Skeleton className="h-3 w-2/3 rounded" />
            </div>
          ))}
        </div>
      </div>
    </LoadingState>
  )
}

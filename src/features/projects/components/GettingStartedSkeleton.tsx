import { LoadingState } from '#/components/states/LoadingState'
import { Skeleton } from '#/components/states/Skeleton'
import { m } from '#/paraglide/messages'
import { cn } from '#/lib/utils'
import { GETTING_STARTED_STEPS } from '../gettingStarted'
import { GETTING_STARTED_LABELS } from '../gettingStartedLabels'

/**
 * "Getting started" in its own frame and size while it is worked out: the title row (36 px, the
 * hide button's height), the progress bar, the next step's row (44 px) and four more (38 px), as
 * `GettingStarted` lays them out, with the steps' own words unseen (a long one wraps the same), so
 * nothing moves when the list comes.
 */
export function GettingStartedSkeleton() {
  return (
    <LoadingState
      label={m.getting_started_loading()}
      className="bg-card flex min-w-0 flex-[1_1_280px] flex-col gap-3.5 rounded-xl border p-5"
    >
      <div data-testid="getting-started-skeleton" className="contents">
        <div className="flex h-9 items-center">
          <Skeleton className="h-4 w-32 rounded" />
        </div>
        <Skeleton className="h-1.5 rounded-full" />
        <ul className="flex flex-col gap-1">
          {GETTING_STARTED_STEPS.map((step, index) => (
            <li
              key={step}
              className={
                index === 0
                  ? 'flex min-h-11 items-center gap-3 p-2'
                  : 'flex items-center gap-3 p-2'
              }
            >
              <Skeleton className="size-[22px] shrink-0 rounded-full" />
              {/* The step's own words, unseen, so a name that takes two lines does here too. */}
              <span
                className={cn(
                  'relative text-sm',
                  index === 0 && 'font-semibold',
                )}
              >
                <span className="invisible">
                  {GETTING_STARTED_LABELS[step]()}
                </span>
                <Skeleton className="absolute inset-x-0 top-0.5 h-4 rounded" />
              </span>
              {index === 0 && (
                <span className="invisible ml-auto text-[13px]">
                  {m.getting_started_next()}
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </LoadingState>
  )
}

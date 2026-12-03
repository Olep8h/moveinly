import { Skeleton } from '#/components/states/Skeleton'
import { buttonVariants } from '#/components/ui/button'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { GETTING_STARTED_STEPS } from '../gettingStarted'

/**
 * The editor's "Getting started 0/5" button while the list is worked out: the button's own box
 * (its words and count, unseen, give the width at every breakpoint) with a skeleton over it, so
 * the header does not move when the button comes. Decorative; it fades in after the usual wait.
 */
export function GettingStartedButtonSkeleton() {
  return (
    <span
      aria-hidden="true"
      data-testid="getting-started-button-skeleton"
      className={cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        // The real button starts with its icon (`has-[>svg]:px-2.5`).
        'loading-state pointer-events-none relative px-2.5',
      )}
    >
      <span className="invisible size-4 shrink-0" />
      <span className="invisible hidden xl:inline">
        {m.getting_started_title()}
      </span>{' '}
      <span className="invisible tabular-nums">
        0/{GETTING_STARTED_STEPS.length}
      </span>
      <Skeleton className="absolute inset-1 rounded-md" />
    </span>
  )
}

import { cn } from '#/lib/utils'

/**
 * One placeholder block in the shape of what is coming: a calm ground with a soft light crossing
 * it (`.skeleton` in `src/styles.css`: only `transform` moves, and nothing under reduced motion).
 * Decorative: the `LoadingState` around it tells assistive technology what is going on.
 */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('skeleton', className)} />
}

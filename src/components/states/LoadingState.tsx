import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { ReactNode } from 'react'

/**
 * Data on its way: skeletons in the shape of the content (the children), which keep its place.
 * They fade in only after a short wait (`.loading-state` in `src/styles.css`, a CSS delay, so it
 * works in server-rendered fallbacks before any script), so a quick answer shows no flash; the
 * region is busy for assistive technology from the start.
 */
export function LoadingState(props: {
  /** What is loading, for screen readers; "Loading…" by default. */
  label?: string
  className?: string
  children?: ReactNode
}) {
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn('loading-state', props.className)}
    >
      <span className="sr-only">{props.label ?? m.states_loading()}</span>
      {props.children}
    </div>
  )
}

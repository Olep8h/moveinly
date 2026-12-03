import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { ReactNode } from 'react'

/**
 * Data on its way: skeletons in the shape of the content (the children), which keep its place.
 * They fade in only after a short wait (`.loading-state` in `src/styles.css`, a CSS delay, so it
 * works in server-rendered fallbacks before any script), so a quick answer shows no flash. The
 * skeletons' container is busy; the status that says so to screen readers is a sibling, not busy
 * itself (a busy live region is not announced).
 */
export function LoadingState(props: {
  /** What is loading, for screen readers; "Loading…" by default. */
  label?: string
  className?: string
  children?: ReactNode
}) {
  return (
    <>
      <span role="status" className="sr-only">
        {props.label ?? m.states_loading()}
      </span>
      <div aria-busy="true" className={cn('loading-state', props.className)}>
        {props.children}
      </div>
    </>
  )
}

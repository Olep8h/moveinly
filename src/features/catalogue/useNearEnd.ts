import { useCallback, useEffect } from 'react'
import type { RefObject } from 'react'
import type { MoreAsk } from './morePages'

/** About six rows of the panel's list. */
const AHEAD_PX = 6 * 124

/**
 * Asks for more when the end of a scrolled list is near (about six rows away), also when the
 * list is too short to scroll at all. Returns the scroll handler: a scroll is the person
 * asking, a check after a new page is the list filling itself (see `mayFetchMore`).
 * `onMore` must be stable (`useCallback`), or the check runs on every render.
 */
export function useNearEnd(
  scrollRef: RefObject<HTMLElement | null>,
  options: {
    hasMore: boolean
    onMore: (asked: MoreAsk) => void
    size: number
  },
) {
  const { hasMore, onMore, size } = options
  const check = useCallback(
    (asked: MoreAsk) => {
      const element = scrollRef.current
      if (!element || !hasMore) return
      const left =
        element.scrollHeight - element.scrollTop - element.clientHeight
      if (left < AHEAD_PX) onMore(asked)
    },
    [scrollRef, hasMore, onMore],
  )
  // A new page, or a list shorter than the panel: check without waiting for a scroll.
  useEffect(() => check('fill'), [check, size])
  return useCallback(() => check('person'), [check])
}

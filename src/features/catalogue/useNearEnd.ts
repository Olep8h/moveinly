import { useCallback, useEffect } from 'react'
import type { RefObject } from 'react'

/** About six rows of the panel's list. */
const AHEAD_PX = 6 * 124

/**
 * Asks for more when the end of a scrolled list is near (about six rows away), also when the
 * list is too short to scroll at all. Returns the scroll handler.
 */
export function useNearEnd(
  scrollRef: RefObject<HTMLElement | null>,
  options: { hasMore: boolean; onMore: () => void; size: number },
) {
  const { hasMore, onMore, size } = options
  const check = useCallback(() => {
    const element = scrollRef.current
    if (!element || !hasMore) return
    const left = element.scrollHeight - element.scrollTop - element.clientHeight
    if (left < AHEAD_PX) onMore()
  }, [scrollRef, hasMore, onMore])
  // A new page, or a list shorter than the panel: check without waiting for a scroll.
  useEffect(check, [check, size])
  return check
}

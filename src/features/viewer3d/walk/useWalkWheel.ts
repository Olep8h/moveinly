import { useEffect, useRef } from 'react'
import type { Walk } from './useWalk'
import type { RefObject } from 'react'

/**
 * A trackpad swipe or a mouse wheel over the 3D view while walking looks around. The listener is not
 * passive (React's are), so the walk can keep a sideways swipe from going back a page.
 */
export function useWalkWheel(
  containerRef: RefObject<HTMLElement | null>,
  walk: Walk,
) {
  const latest = useRef(walk.onWheel)
  useEffect(() => {
    latest.current = walk.onWheel
  })
  useEffect(() => {
    const element = containerRef.current
    if (!element) return
    const onWheel = (event: WheelEvent) => latest.current(event)
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => element.removeEventListener('wheel', onWheel)
  }, [containerRef])
}

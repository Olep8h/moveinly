import { useEffect } from 'react'
import { takeOwedFocus } from './focus'
import type { RefObject } from 'react'

/** The canvas, once in the page, takes the focus it was sent while it was loading. */
export function useOwedFocus(containerRef: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    if (containerRef.current) takeOwedFocus(containerRef.current)
  }, [containerRef])
}

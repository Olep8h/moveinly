import { useEffect } from 'react'
import { forgetOwedFocus, takeOwedFocus } from './focus'
import type { RefObject } from 'react'

/**
 * The canvas, once in the page, takes the focus it was sent while it was loading. A focus owed
 * when it goes (the 3D view) is dropped.
 */
export function useOwedFocus(containerRef: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    if (containerRef.current) takeOwedFocus(containerRef.current)
    return forgetOwedFocus
  }, [containerRef])
}

/**
 * For the editor as a whole: a focus owed to a canvas that never came (the editor was left while
 * it loaded) is dropped, so the next editor's canvas does not take it.
 */
export function useForgetOwedFocusOnLeave() {
  useEffect(() => forgetOwedFocus, [])
}

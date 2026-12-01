import { useLayoutEffect, useState } from 'react'
import type { RefObject } from 'react'

/**
 * Where a list starts on the page (the window scrolls it), for a window-virtualised list:
 * measured again whenever the list or anything above it changes size.
 */
export function useListTop(ref: RefObject<HTMLElement | null>): number {
  const [top, setTop] = useState(0)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () =>
      setTop(element.getBoundingClientRect().top + window.scrollY)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    observer.observe(document.body)
    return () => observer.disconnect()
  }, [ref])
  return top
}

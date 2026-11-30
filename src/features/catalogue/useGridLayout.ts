import { useLayoutEffect, useState } from 'react'
import { columnsFor } from './catalogGrid'
import type { RefObject } from 'react'

/**
 * The grid's columns (from its width) and where it starts on the page (the window scrolls it):
 * measured again whenever the grid or anything above it changes size.
 */
export function useGridLayout(ref: RefObject<HTMLElement | null>) {
  const [layout, setLayout] = useState({ columns: 1, width: 0, top: 0 })
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const measure = () => {
      const rect = element.getBoundingClientRect()
      const next = {
        columns: columnsFor(rect.width),
        width: rect.width,
        top: rect.top + window.scrollY,
      }
      setLayout((before) =>
        before.columns === next.columns &&
        before.width === next.width &&
        before.top === next.top
          ? before
          : next,
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    observer.observe(document.body)
    return () => observer.disconnect()
  }, [ref])
  return layout
}

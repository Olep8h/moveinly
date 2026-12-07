import { useEffect, useState } from 'react'
import type { RefObject } from 'react'
import type { ViewBox } from './previewFrame'

interface Box {
  width: number
  height: number
}

/**
 * How many of the sheet's pixels one pixel of the screen is in the figure at `view`, so lines and
 * names keep their size on the screen as the view zooms. Before the figure is measured, a guess
 * for a figure 600 pixels wide. Browser only.
 */
export function useScreenPixel(
  svg: RefObject<SVGSVGElement | null>,
  view: ViewBox,
): number {
  const [box, setBox] = useState<Box | null>(null)
  useEffect(() => {
    const element = svg.current
    if (!element) return
    const measure = () => {
      const rect = element.getBoundingClientRect()
      setBox(
        rect.width > 0 && rect.height > 0
          ? { width: rect.width, height: rect.height }
          : null,
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [svg])
  if (!box) return Math.max(view.width, view.height) / 600
  // "meet": the view is fitted by its tighter side.
  return Math.max(view.width / box.width, view.height / box.height)
}

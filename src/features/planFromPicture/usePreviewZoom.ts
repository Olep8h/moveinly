import { useCallback, useMemo, useState } from 'react'
import {
  ZOOM_STEP,
  clientToSheet,
  panView,
  pixelsPerUnit,
  revealInView,
  viewForKey,
  viewLimits,
  viewMiddle,
  zoomView,
} from './previewFrame'
import type { Point } from '#/domain'
import type { ElementBox, ViewBox } from './previewFrame'
import type { Size } from './tiles'

/**
 * The part of the sheet the result step shows: it opens on `frame` (the draft with a margin),
 * then the buttons, the wheel, a pinch, a drag and the keys zoom and move it. The switch between
 * picture and draft keeps it. Browser only.
 */
export function usePreviewZoom(sheet: Size, frame: ViewBox) {
  const [view, setView] = useState<ViewBox>(frame)
  const limits = useMemo(() => viewLimits(sheet, frame), [sheet, frame])
  const zoomAt = useCallback(
    (factor: number, at?: Point) =>
      setView((current) =>
        zoomView(current, factor, at ?? viewMiddle(current), limits, sheet),
      ),
    [limits, sheet],
  )
  /** Zoomed about the point of the screen `client` in the figure's `element` box. */
  const zoomAtScreen = useCallback(
    (factor: number, client: Point, element: ElementBox) =>
      setView((current) =>
        zoomView(
          current,
          factor,
          clientToSheet(element, current, client),
          limits,
          sheet,
        ),
      ),
    [limits, sheet],
  )
  /** The picture dragged by `dx`, `dy` screen pixels: the view goes the other way. */
  const dragScreen = useCallback(
    (dx: number, dy: number, element: ElementBox) =>
      setView((current) => {
        const scale = pixelsPerUnit(element, current)
        if (!(scale > 0)) return current
        return panView(current, -dx / scale, -dy / scale, sheet)
      }),
    [sheet],
  )
  return {
    view,
    zoomAtScreen,
    dragScreen,
    zoomIn: () => zoomAt(ZOOM_STEP),
    zoomOut: () => zoomAt(1 / ZOOM_STEP),
    fit: () => setView(frame),
    /** Moves the view so that what got the focus, between `a` and `b`, is in it. */
    reveal: (a: Point, b: Point) =>
      setView((current) => revealInView(current, a, b, sheet)),
    /** A key on the figure: true when it did something. */
    key: (key: string): boolean => {
      const next = viewForKey(view, key, frame, limits, sheet)
      if (!next) return false
      setView(next)
      return true
    },
  }
}

export type PreviewZoom = ReturnType<typeof usePreviewZoom>

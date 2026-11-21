import { useEffect } from 'react'
import { useEditorStore } from '../state/EditorStoreProvider'
import type { RefObject } from 'react'

/** Wheel delta (px) to zoom factor: one mouse wheel notch (about 100 px) zooms by roughly 16%. */
const WHEEL_ZOOM_SENSITIVITY = 0.0015
const WHEEL_LINE_HEIGHT_PX = 16

/**
 * Keeps the editor told how large the canvas element is, and zooms at the cursor when the
 * wheel is turned over the workspace.
 */
export function useCanvasViewport(
  containerRef: RefObject<HTMLDivElement | null>,
): void {
  const store = useEditorStore()

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const { setCanvasSize, zoomBy } = store.getState()

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setCanvasSize({ width, height })
    })
    observer.observe(container)

    // React registers wheel listeners as passive, so the page would scroll or zoom along.
    const onWheel = (event: WheelEvent) => {
      // Lists inside panels keep their own scrolling.
      if (
        event.target instanceof Element &&
        event.target.closest('[data-wheel-scroll]')
      )
        return
      event.preventDefault()
      const rect = container.getBoundingClientRect()
      const deltaPx =
        event.deltaMode === WheelEvent.DOM_DELTA_LINE
          ? event.deltaY * WHEEL_LINE_HEIGHT_PX
          : event.deltaY
      zoomBy(Math.exp(-deltaPx * WHEEL_ZOOM_SENSITIVITY), {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      })
    }
    // The overlays (dimensions, corner handles, panels) are siblings of the canvas, so listen one level up.
    const wheelTarget = container.parentElement ?? container
    wheelTarget.addEventListener('wheel', onWheel, { passive: false })

    return () => {
      observer.disconnect()
      wheelTarget.removeEventListener('wheel', onWheel)
    }
  }, [store, containerRef])
}

import { useEffect } from 'react'
import { listenForSafariPinch } from '#/lib/safariPinch'
import { useEditorStore } from '../state/EditorStoreProvider'
import type { RefObject } from 'react'

/** Wheel delta (px) to zoom factor: one mouse wheel notch (about 100 px) zooms by roughly 16%. */
const WHEEL_ZOOM_SENSITIVITY = 0.0015
const WHEEL_LINE_HEIGHT_PX = 16

/**
 * Keeps the editor told how large the canvas element is, and zooms at the cursor when the
 * wheel is turned over the workspace, or at the fingers when Safari's touchpad pinch is (Chromium
 * and Firefox send that pinch as a wheel with Ctrl held).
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

    // Lists inside panels keep their own scrolling.
    const inScrollingList = (target: EventTarget | null) =>
      target instanceof Element &&
      target.closest('[data-wheel-scroll]') !== null
    // The overlays (dimensions, corner handles, panels) are siblings of the canvas, so listen one level up.
    const wheelTarget = container.parentElement ?? container
    const pinch = listenForSafariPinch(
      wheelTarget,
      (factor, client) => {
        const rect = container.getBoundingClientRect()
        zoomBy(
          factor,
          client
            ? { x: client.x - rect.left, y: client.y - rect.top }
            : { x: rect.width / 2, y: rect.height / 2 },
        )
      },
      inScrollingList,
    )

    // React registers wheel listeners as passive, so the page would scroll or zoom along.
    const onWheel = (event: WheelEvent) => {
      if (inScrollingList(event.target)) return
      event.preventDefault()
      // Safari's pinch is zoomed by its gesture events; a wheel meanwhile would zoom it twice.
      if (pinch.isPinching()) return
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
    wheelTarget.addEventListener('wheel', onWheel, { passive: false })

    return () => {
      observer.disconnect()
      pinch.stop()
      wheelTarget.removeEventListener('wheel', onWheel)
    }
  }, [store, containerRef])
}

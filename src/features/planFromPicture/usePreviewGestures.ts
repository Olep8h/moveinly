import { useEffect, useRef } from 'react'
import { listenForSafariPinch } from '#/lib/safariPinch'
import { wheelFactor } from './previewFrame'
import type { KeyboardEvent, PointerEvent, RefObject } from 'react'
import type { Point } from '#/domain'
import type { PreviewZoom } from './usePreviewZoom'

/** A pointer that moved less than this many screen pixels between down and up is a click; a finger rolls more. */
const TAP_SLOP_PX = { mouse: 4, touch: 10 }

interface Gesture {
  pointers: Map<number, Point>
  start: Point | null
  moved: boolean
}

const at = (event: { clientX: number; clientY: number }): Point => ({
  x: event.clientX,
  y: event.clientY,
})
const middle = (a: Point, b: Point): Point => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
})
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

/**
 * The figure's gestures: a drag moves the view, two fingers pinch it, Ctrl or ⌘ with the wheel
 * (a touchpad's pinch too; Safari's comes as its own gesture events) zooms at the pointer, the keys move and zoom it while it has the
 * focus. A press that hardly moved is a click (`onTap`: the calibration's mark, a door's turn): a
 * drag never is.
 * A plain wheel is left to the page. Browser only.
 */
export function usePreviewGestures(
  svg: RefObject<SVGSVGElement | null>,
  zoom: PreviewZoom,
  onTap: ((client: Point, pointerType: string) => void) | null,
) {
  const gesture = useRef<Gesture>({
    pointers: new Map(),
    start: null,
    moved: false,
  })
  const zoomAtScreen = zoom.zoomAtScreen
  useEffect(() => {
    const element = svg.current
    if (!element) return
    const pinch = listenForSafariPinch(element, (factor, client) => {
      const box = element.getBoundingClientRect()
      zoomAtScreen(
        factor,
        client ?? { x: box.left + box.width / 2, y: box.top + box.height / 2 },
        box,
      )
    })
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      // Safari's pinch is zoomed by its gesture events; a wheel meanwhile would zoom it twice.
      if (pinch.isPinching()) return
      zoomAtScreen(
        wheelFactor(event.deltaY, event.deltaMode),
        at(event),
        element.getBoundingClientRect(),
      )
    }
    // Not React's listener: that one is passive, and the page's own zoom must be stopped.
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      pinch.stop()
      element.removeEventListener('wheel', onWheel)
    }
  }, [svg, zoomAtScreen])

  const release = (pointerId: number) => {
    const { pointers } = gesture.current
    pointers.delete(pointerId)
    if (pointers.size === 0) gesture.current.start = null
  }

  return {
    onPointerDown: (event: PointerEvent<SVGSVGElement>) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      const g = gesture.current
      event.currentTarget.setPointerCapture(event.pointerId)
      g.pointers.set(event.pointerId, at(event))
      if (g.pointers.size === 1) {
        g.start = at(event)
        g.moved = false
      } else {
        // A second finger: a pinch, never a click.
        g.moved = true
      }
    },
    onPointerMove: (event: PointerEvent<SVGSVGElement>) => {
      const g = gesture.current
      const previous = g.pointers.get(event.pointerId)
      if (!previous) return
      const now = at(event)
      const box = event.currentTarget.getBoundingClientRect()
      if (g.pointers.size === 1) {
        const slop =
          event.pointerType === 'mouse' ? TAP_SLOP_PX.mouse : TAP_SLOP_PX.touch
        if (!g.moved && g.start && distance(g.start, now) > slop) g.moved = true
        if (g.moved)
          zoom.dragScreen(now.x - previous.x, now.y - previous.y, box)
        g.pointers.set(event.pointerId, now)
        return
      }
      const other = [...g.pointers].find(([id]) => id !== event.pointerId)
      g.pointers.set(event.pointerId, now)
      if (!other) return
      const before = distance(previous, other[1])
      const after = distance(now, other[1])
      const was = middle(previous, other[1])
      const is = middle(now, other[1])
      if (before > 0) zoom.zoomAtScreen(after / before, was, box)
      zoom.dragScreen(is.x - was.x, is.y - was.y, box)
    },
    onPointerUp: (event: PointerEvent<SVGSVGElement>) => {
      const g = gesture.current
      if (!g.pointers.has(event.pointerId)) return
      const isTap = g.pointers.size === 1 && !g.moved
      release(event.pointerId)
      if (isTap && onTap) onTap(at(event), event.pointerType)
    },
    onPointerCancel: (event: PointerEvent<SVGSVGElement>) =>
      release(event.pointerId),
    onLostPointerCapture: (event: PointerEvent<SVGSVGElement>) =>
      release(event.pointerId),
    onKeyDown: (event: KeyboardEvent<SVGSVGElement>) => {
      // A line's end moves with the arrows itself; Ctrl or ⌘ with + and - zoom the page.
      if (event.defaultPrevented || event.ctrlKey || event.metaKey) return
      if (event.altKey) return
      if (zoom.key(event.key)) event.preventDefault()
    },
  }
}

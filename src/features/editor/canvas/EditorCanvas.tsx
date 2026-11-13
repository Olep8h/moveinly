import { useEffect, useRef } from 'react'
import { Stage } from 'react-konva'
import { m } from '#/paraglide/messages'
import { useEditor } from '../state/EditorStoreProvider'
import { GridLayer } from './GridLayer'
import type { KeyboardEvent, PointerEvent } from 'react'
import type { Point } from '#/domain'

const KEY_PAN_STEP_PX = 40
const KEY_PAN_FAST_STEP_PX = 200
const KEY_ZOOM_FACTOR = 1.25
/** Wheel delta (px) to zoom factor: one mouse wheel notch (about 100 px) zooms by roughly 16%. */
const WHEEL_ZOOM_SENSITIVITY = 0.0015
const WHEEL_LINE_HEIGHT_PX = 16

function distanceBetween(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

function midpointOf(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

/**
 * The plan canvas: grid, zoom and pan.
 * Mouse: wheel zooms at the cursor, drag pans. Touch: drag pans, pinch zooms.
 * Keyboard (when focused): arrows pan, + and - zoom, 0 resets the view.
 */
export default function EditorCanvas() {
  const containerRef = useRef<HTMLDivElement>(null)
  /** Active pointers in canvas coordinates, by pointer id. */
  const pointersRef = useRef(new Map<number, Point>())

  const viewport = useEditor((state) => state.viewport)
  const canvasSize = useEditor((state) => state.canvasSize)
  const setCanvasSize = useEditor((state) => state.setCanvasSize)
  const panBy = useEditor((state) => state.panBy)
  const zoomBy = useEditor((state) => state.zoomBy)
  const resetView = useEditor((state) => state.resetView)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setCanvasSize({ width, height })
    })
    observer.observe(container)

    // React registers wheel listeners as passive, so the page would scroll or zoom along.
    const onWheel = (event: WheelEvent) => {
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
    container.addEventListener('wheel', onWheel, { passive: false })

    return () => {
      observer.disconnect()
      container.removeEventListener('wheel', onWheel)
    }
  }, [setCanvasSize, zoomBy])

  const toCanvasPoint = (event: PointerEvent<HTMLDivElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    // Primary or middle mouse button, touch or pen.
    if (event.button !== 0 && event.button !== 1) return
    event.currentTarget.setPointerCapture(event.pointerId)
    pointersRef.current.set(event.pointerId, toCanvasPoint(event))
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const pointers = pointersRef.current
    const previous = pointers.get(event.pointerId)
    if (!previous) return
    const current = toCanvasPoint(event)

    if (pointers.size === 1) {
      panBy(current.x - previous.x, current.y - previous.y)
    } else if (pointers.size === 2) {
      // Pinch: follow the midpoint and scale by the change in finger distance.
      const [otherId] = [...pointers.keys()].filter(
        (id) => id !== event.pointerId,
      )
      const other = pointers.get(otherId)
      if (other) {
        const midBefore = midpointOf(previous, other)
        const midAfter = midpointOf(current, other)
        const spreadBefore = distanceBetween(previous, other)
        panBy(midAfter.x - midBefore.x, midAfter.y - midBefore.y)
        if (spreadBefore > 0)
          zoomBy(distanceBetween(current, other) / spreadBefore, midAfter)
      }
    }
    pointers.set(event.pointerId, current)
  }

  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(event.pointerId)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const step = event.shiftKey ? KEY_PAN_FAST_STEP_PX : KEY_PAN_STEP_PX

    switch (event.key) {
      case 'ArrowLeft':
        panBy(step, 0)
        break
      case 'ArrowRight':
        panBy(-step, 0)
        break
      case 'ArrowUp':
        panBy(0, step)
        break
      case 'ArrowDown':
        panBy(0, -step)
        break
      case '+':
      case '=':
        zoomBy(KEY_ZOOM_FACTOR)
        break
      case '-':
      case '_':
        zoomBy(1 / KEY_ZOOM_FACTOR)
        break
      case '0':
        resetView()
        break
      default:
        return
    }
    event.preventDefault()
  }

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label={m.editor_canvas_label()}
      aria-describedby="editor-canvas-help"
      tabIndex={0}
      data-testid="editor-canvas"
      className="focus-visible:ring-ring absolute inset-0 cursor-grab touch-none overflow-hidden outline-none select-none focus-visible:ring-2 focus-visible:ring-inset active:cursor-grabbing"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onKeyDown={onKeyDown}
    >
      <p id="editor-canvas-help" className="sr-only">
        {m.editor_canvas_help()}
      </p>
      {canvasSize && (
        <Stage width={canvasSize.width} height={canvasSize.height}>
          <GridLayer viewport={viewport} size={canvasSize} />
        </Stage>
      )}
    </div>
  )
}

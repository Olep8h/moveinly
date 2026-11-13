import { useEffect, useRef, useState } from 'react'
import { Stage } from 'react-konva'
import { pxToMm, roundPoint, snapToGrid, vec } from '#/domain'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import { useEditor, useEditorStore } from '../state/EditorStoreProvider'
import { GridLayer } from './GridLayer'
import { RoomsLayer } from './RoomsLayer'
import { pickGridSteps } from './grid'
import { findRoomAt } from './roomView'
import type { KeyboardEvent, PointerEvent } from 'react'
import type { Point } from '#/domain'

const KEY_PAN_STEP_PX = 40
const KEY_PAN_FAST_STEP_PX = 200
const KEY_ZOOM_FACTOR = 1.25
/** Wheel delta (px) to zoom factor: one mouse wheel notch (about 100 px) zooms by roughly 16%. */
const WHEEL_ZOOM_SENSITIVITY = 0.0015
const WHEEL_LINE_HEIGHT_PX = 16
/** A press that moves less than this is a click, not a drag. */
const CLICK_TOLERANCE_PX = 3
/** Size of the room added from the keyboard, in millimetres. */
const DEFAULT_ROOM = { width: 4000, depth: 3000 }

type Gesture =
  | { kind: 'pan'; travelledPx: number; deselectOnClick: boolean }
  | { kind: 'draw'; start: Point }
  /** `grabOffset` goes from the grabbed plan point to the room's first point. */
  | { kind: 'move'; roomId: string; grabOffset: Point }

function midpointOf(a: Point, b: Point): Point {
  return vec.scale(vec.add(a, b), 0.5)
}

/**
 * The plan canvas.
 * Mouse: wheel zooms at the cursor; drag on empty space pans; drag a room to move it;
 * with the Room tool, drag to draw. Middle button or Space + drag always pans.
 * Touch: one finger does the same as the mouse, two fingers pan and pinch-zoom.
 * Keyboard (when focused): arrows move the selected room or pan, + and - zoom, 0 resets the view,
 * Enter with the Room tool adds a room in the middle of the view.
 * Hold Alt while drawing or moving to turn grid snapping off.
 */
export default function EditorCanvas() {
  const containerRef = useRef<HTMLDivElement>(null)
  /** Active pointers in canvas coordinates, by pointer id. */
  const pointersRef = useRef(new Map<number, Point>())
  const gestureRef = useRef<Gesture | null>(null)
  const [isSpaceHeld, setIsSpaceHeld] = useState(false)

  const store = useEditorStore()
  const plan = useEditor((state) => state.plan)
  const viewport = useEditor((state) => state.viewport)
  const canvasSize = useEditor((state) => state.canvasSize)
  const tool = useEditor((state) => state.tool)
  const selectedRoomId = useEditor((state) => state.selectedRoomId)
  const draftRect = useEditor((state) => state.draftRect)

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
  }, [store])

  const toCanvasPoint = (event: PointerEvent<HTMLDivElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  /** Snaps a plan point to the visible grid, or only rounds it when snapping is off. */
  const snap = (point: Point, snapOff: boolean): Point => {
    if (snapOff) return roundPoint(point)
    return snapToGrid(
      point,
      pickGridSteps(store.getState().viewport.scale).minor,
    )
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    // Primary or middle mouse button, touch or pen.
    if (event.button !== 0 && event.button !== 1) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const canvasPoint = toCanvasPoint(event)
    const pointers = pointersRef.current
    pointers.set(event.pointerId, canvasPoint)

    const state = store.getState()
    if (pointers.size > 1) {
      // A second finger turns whatever was happening into pan and pinch.
      state.setDraftRect(null)
      gestureRef.current = {
        kind: 'pan',
        travelledPx: Infinity,
        deselectOnClick: false,
      }
      return
    }

    const planPoint = pxToMm(canvasPoint, state.viewport)
    if (event.button === 1 || isSpaceHeld) {
      gestureRef.current = {
        kind: 'pan',
        travelledPx: 0,
        deselectOnClick: false,
      }
    } else if (state.tool === 'rect') {
      const start = snap(planPoint, event.altKey)
      gestureRef.current = { kind: 'draw', start }
      state.setDraftRect({ a: start, b: start })
    } else {
      const room = findRoomAt(state.plan, planPoint)
      if (room) {
        state.selectRoom(room.id)
        gestureRef.current = {
          kind: 'move',
          roomId: room.id,
          grabOffset: vec.sub(room.points[0], planPoint),
        }
      } else {
        gestureRef.current = {
          kind: 'pan',
          travelledPx: 0,
          deselectOnClick: true,
        }
      }
    }
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const pointers = pointersRef.current
    const previous = pointers.get(event.pointerId)
    const gesture = gestureRef.current
    if (!previous || !gesture) return
    const current = toCanvasPoint(event)
    pointers.set(event.pointerId, current)
    const state = store.getState()

    if (pointers.size === 2) {
      // Pinch: follow the midpoint and scale by the change in finger distance.
      const [otherId] = [...pointers.keys()].filter(
        (id) => id !== event.pointerId,
      )
      const other = pointers.get(otherId)
      if (!other) return
      const midBefore = midpointOf(previous, other)
      const midAfter = midpointOf(current, other)
      const spreadBefore = vec.distance(previous, other)
      state.panBy(midAfter.x - midBefore.x, midAfter.y - midBefore.y)
      if (spreadBefore > 0)
        state.zoomBy(vec.distance(current, other) / spreadBefore, midAfter)
      return
    }
    if (pointers.size !== 1) return

    const planPoint = pxToMm(current, state.viewport)
    switch (gesture.kind) {
      case 'pan':
        gesture.travelledPx += vec.distance(previous, current)
        state.panBy(current.x - previous.x, current.y - previous.y)
        break
      case 'draw':
        state.setDraftRect({
          a: gesture.start,
          b: snap(planPoint, event.altKey),
        })
        break
      case 'move': {
        const room = state.plan.rooms.find(
          (candidate) => candidate.id === gesture.roomId,
        )
        if (!room) break
        // Snap where the room's first corner should be, then move the room by the difference.
        const target = snap(
          vec.add(planPoint, gesture.grabOffset),
          event.altKey,
        )
        const delta = vec.sub(target, room.points[0])
        if (delta.x !== 0 || delta.y !== 0) state.moveRoom(room.id, delta)
        break
      }
    }
  }

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const pointers = pointersRef.current
    const wasTracked = pointers.delete(event.pointerId)
    const gesture = gestureRef.current
    if (!wasTracked || !gesture || pointers.size > 0) return
    gestureRef.current = null
    const state = store.getState()

    if (gesture.kind === 'draw') {
      const end = snap(
        pxToMm(toCanvasPoint(event), state.viewport),
        event.altKey,
      )
      const name = m.editor_room_default_name({
        number: state.plan.rooms.length + 1,
      })
      // Too small to be a room (for example a plain click): drop the draft, keep the tool.
      if (state.addRectRoom(gesture.start, end, name) === null)
        state.setDraftRect(null)
    } else if (
      gesture.kind === 'pan' &&
      gesture.deselectOnClick &&
      gesture.travelledPx < CLICK_TOLERANCE_PX
    ) {
      state.selectRoom(null)
    }
  }

  const onPointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(event.pointerId)
    if (pointersRef.current.size === 0) {
      gestureRef.current = null
      store.getState().setDraftRect(null)
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Keys pressed in a child control (none today) are not canvas commands.
    if (event.target !== event.currentTarget) return
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const state = store.getState()
    const panStep = event.shiftKey ? KEY_PAN_FAST_STEP_PX : KEY_PAN_STEP_PX

    /** Arrows move the selected room by one grid step (ten with Shift), otherwise they pan. */
    const arrow = (dx: number, dy: number) => {
      if (state.selectedRoomId) {
        const step =
          pickGridSteps(state.viewport.scale).minor * (event.shiftKey ? 10 : 1)
        state.moveRoom(state.selectedRoomId, { x: dx * step, y: dy * step })
      } else {
        state.panBy(-dx * panStep, -dy * panStep)
      }
    }

    switch (event.key) {
      case 'ArrowLeft':
        arrow(-1, 0)
        break
      case 'ArrowRight':
        arrow(1, 0)
        break
      case 'ArrowUp':
        arrow(0, -1)
        break
      case 'ArrowDown':
        arrow(0, 1)
        break
      case '+':
      case '=':
        state.zoomBy(KEY_ZOOM_FACTOR)
        break
      case '-':
      case '_':
        state.zoomBy(1 / KEY_ZOOM_FACTOR)
        break
      case '0':
        state.resetView()
        break
      case ' ':
        setIsSpaceHeld(true)
        break
      case 'Enter': {
        if (state.tool !== 'rect' || !state.canvasSize) return
        const centre = pxToMm(
          { x: state.canvasSize.width / 2, y: state.canvasSize.height / 2 },
          state.viewport,
        )
        const corner = snap(
          {
            x: centre.x - DEFAULT_ROOM.width / 2,
            y: centre.y - DEFAULT_ROOM.depth / 2,
          },
          false,
        )
        state.addRectRoom(
          corner,
          {
            x: corner.x + DEFAULT_ROOM.width,
            y: corner.y + DEFAULT_ROOM.depth,
          },
          m.editor_room_default_name({ number: state.plan.rooms.length + 1 }),
        )
        break
      }
      default:
        return
    }
    event.preventDefault()
  }

  const cursorClass = isSpaceHeld
    ? 'cursor-grab active:cursor-grabbing'
    : tool === 'rect'
      ? 'cursor-crosshair'
      : 'cursor-default'

  return (
    <div
      ref={containerRef}
      role="application"
      aria-label={m.editor_canvas_label()}
      aria-describedby="editor-canvas-help"
      tabIndex={0}
      data-testid="editor-canvas"
      className={`focus-visible:ring-ring absolute inset-0 touch-none overflow-hidden outline-none select-none focus-visible:ring-2 focus-visible:ring-inset ${cursorClass}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onKeyDown={onKeyDown}
      onKeyUp={(event) => {
        if (event.key === ' ') setIsSpaceHeld(false)
      }}
      onBlur={() => setIsSpaceHeld(false)}
    >
      <p id="editor-canvas-help" className="sr-only">
        {m.editor_canvas_help()}
      </p>
      {canvasSize && (
        <Stage width={canvasSize.width} height={canvasSize.height}>
          <GridLayer viewport={viewport} size={canvasSize} />
          <RoomsLayer
            plan={plan}
            viewport={viewport}
            selectedRoomId={selectedRoomId}
            draftRect={draftRect}
            locale={getLocale()}
          />
        </Stage>
      )}
    </div>
  )
}

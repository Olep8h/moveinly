import { useRef, useState } from 'react'
import { pxToMm, vec } from '#/domain'
import { useIsPhoneLayout } from '../phone/EditorLayoutContext'
import { useEditorStore } from '../state/EditorStoreProvider'
import { CLICK_TOLERANCE_PX } from './gesture'
import { finishGesture, selectBelow } from './gestureEnd'
import { continueGesture } from './gestureMove'
import { hoverAt, pinchGesture, startGesture } from './gestureStart'
import { midpointOf, pickAt } from './picking'
import { nextRoomName } from './placement'
import { keepTapTailOn } from './tapTail'
import type { MouseEvent, PointerEvent } from 'react'
import type { Point } from '#/domain'
import type { Selection } from '../state/editorStore'
import type { Gesture } from './gesture'
import type { WallCursor } from './picking'
import type { Placement } from './gestureEnd'

/** Where an event happened, in pixels from the corner of the element it is handled on. */
function toCanvasPoint(
  event: PointerEvent<HTMLElement> | MouseEvent<HTMLElement>,
): Point {
  const rect = event.currentTarget.getBoundingClientRect()
  return { x: event.clientX - rect.left, y: event.clientY - rect.top }
}

/**
 * The pointer on the plan: one pointer draws, moves and pans (see `gesture.ts`), two pan and
 * pinch-zoom. Returns the handlers for the canvas element, and the cursor to show over a wall
 * of a room that can be dragged.
 */
export function useCanvasPointer() {
  const store = useEditorStore()
  const isPhone = useIsPhoneLayout()
  /** Active pointers in canvas coordinates, by pointer id. */
  const pointersRef = useRef(new Map<number, Point>())
  const gestureRef = useRef<Gesture | null>(null)
  /** The cursor over a wall of a room that can be dragged: it shows which way the wall moves. */
  const [wallCursor, setWallCursor] = useState<WallCursor | null>(null)
  /** Where the current press with the Select tool began, and what was selected before it. */
  const pressRef = useRef<{
    at: Point
    selection: Selection | null
    isAltHeld: boolean
  } | null>(null)
  const lastPlacementRef = useRef<Placement | null>(null)

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    // Primary or middle mouse button, touch or pen.
    if (event.button !== 0 && event.button !== 1) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const canvasPoint = toCanvasPoint(event)
    const pointers = pointersRef.current
    pointers.set(event.pointerId, canvasPoint)

    const state = store.getState()
    if (pointers.size > 1) {
      gestureRef.current = pinchGesture(state)
      return
    }
    // Remembered for Alt + click (see onPointerUp): a press always takes hold of the thing on top,
    // so that Alt + drag still moves it without snapping.
    const selectedBefore = state.selection
    const started = startGesture(state, {
      canvasPoint,
      isPan: event.button === 1 || state.isPanKeyHeld,
      altKey: event.altKey,
      isPhone,
    })
    gestureRef.current = started.gesture
    if (started.usesSelectTool)
      pressRef.current = {
        at: canvasPoint,
        selection: selectedBefore,
        isAltHeld: event.altKey,
      }
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const pointers = pointersRef.current
    const current = toCanvasPoint(event)
    const previous = pointers.get(event.pointerId)
    const state = store.getState()

    if (!previous) {
      // A phone draws nothing and drags no wall: nothing follows the pointer.
      if (isPhone) return
      // Hovering: drafts follow the pointer.
      const wall = hoverAt(state, current, event.altKey)
      state.hoverWall(wall && { roomId: wall.roomId, pointId: wall.pointId })
      setWallCursor(wall?.cursor ?? null)
      return
    }

    const gesture = gestureRef.current
    if (!gesture) return
    pointers.set(event.pointerId, current)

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
    gestureRef.current = continueGesture(state, gesture, {
      previous,
      current,
      altKey: event.altKey,
    })
  }

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const pointers = pointersRef.current
    const wasTracked = pointers.delete(event.pointerId)
    const gesture = gestureRef.current
    if (!wasTracked || !gesture || pointers.size > 0) return
    gestureRef.current = null
    if (event.pointerType === 'touch') keepTapTailOn(event.currentTarget)
    const state = store.getState()
    const canvasPoint = toCanvasPoint(event)
    // The drag is over: the lines that showed where the item lined up go. A snap's pulse plays to its
    // end (`SnapPulse` takes it away), so one caught just before the drop is still seen.
    state.setGuides([])

    // Alt + click, without a drag: step down to what lies under the thing that was selected.
    const press = pressRef.current
    pressRef.current = null
    if (
      press?.isAltHeld &&
      state.tool === 'select' &&
      vec.distance(press.at, canvasPoint) < CLICK_TOLERANCE_PX
    ) {
      selectBelow(state, canvasPoint, press.selection)
      return
    }
    lastPlacementRef.current = finishGesture(
      state,
      gesture,
      { canvasPoint, altKey: event.altKey, timeStamp: event.timeStamp },
      lastPlacementRef.current,
    )
  }

  const onPointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    // The capture is also released after every ordinary pointerup, which ended the gesture already:
    // a shape begun with a click stays open then.
    if (!pointersRef.current.delete(event.pointerId)) return
    if (pointersRef.current.size === 0) {
      gestureRef.current = null
      store.getState().setGuides([])
      store.getState().setSnapPulse(null)
      store.getState().setDraftRect(null)
      store.getState().setDraftWall(null)
    }
  }

  return {
    wallCursor,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      // Capture can be lost without a pointerup (a system dialog, a context menu): end the gesture.
      onLostPointerCapture: onPointerCancel,
      onPointerLeave: () => {
        store.getState().hoverOpening(null, 0)
        store.getState().hoverWall(null)
        store.getState().setHoverPoint(null)
        setWallCursor(null)
      },
      onDoubleClick: () => {
        // The second click of a double click lands on the corner the first one placed.
        const state = store.getState()
        if (state.tool === 'polygon')
          state.finishDraftPolygon(nextRoomName(state))
      },
    },
    /**
     * A right click (or a long press) acts on what is under the pointer, so select it first.
     * On empty space there is nothing to offer: no menu. From the keyboard (Shift+F10, the menu key)
     * the menu is for the current selection.
     */
    onContextMenu: (event: MouseEvent<HTMLElement>) => {
      // A phone has no menu: a long press is not a right click there, the sheet has the actions.
      if (isPhone) return event.preventDefault()
      const state = store.getState()
      // The right button, or Ctrl+click on a Mac.
      const isFromPointer = event.button === 2 || event.ctrlKey
      if (isFromPointer) {
        const picked =
          state.tool === 'select'
            ? pickAt(state, pxToMm(toCanvasPoint(event), state.viewport))
            : null
        state.select(picked)
      }
      // Without a selection the menu would be empty; this also keeps the browser's own menu away.
      if (!store.getState().selection) event.preventDefault()
    },
  }
}

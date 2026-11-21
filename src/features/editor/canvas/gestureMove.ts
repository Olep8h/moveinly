// How a gesture goes on while its pointer moves.
import { pxToMm, snapToGrid, vec } from '#/domain'
import { CLICK_TOLERANCE_PX } from './gesture'
import { pickGridSteps } from './grid'
import { movableOf } from './picking'
import { snapPoint, wallEndFor } from './placement'
import { snapInPlan } from './snapping'
import type { Point } from '#/domain'
import type { EditorState } from '../state/editorStore'
import type { Gesture } from './gesture'

/** A dragged door or window jumps to another wall when the pointer is this close to it. */
const HOST_DRAG_REACH_PX = 32

const CANCELLED: Gesture = { kind: 'cancelled' }

/**
 * Carries a gesture on as its pointer moves. Returns the gesture to go on with: the same one,
 * or "cancelled" when what it was about is gone (Escape or a tool change during the drag).
 */
export function continueGesture(
  state: EditorState,
  gesture: Gesture,
  move: { previous: Point; current: Point; altKey: boolean },
): Gesture {
  const { previous, current, altKey } = move
  const planPoint = pxToMm(current, state.viewport)
  switch (gesture.kind) {
    case 'pan':
      gesture.travelledPx += vec.distance(previous, current)
      state.panBy(current.x - previous.x, current.y - previous.y)
      return gesture
    case 'draw':
      // Escape or a tool change dropped the draft mid-drag.
      if (!state.draftRect) return CANCELLED
      state.setDraftRect({
        a: gesture.start,
        b: snapPoint(state, planPoint, altKey),
      })
      return gesture
    case 'drawWall':
      if (!state.draftWall) return CANCELLED
      state.setDraftWall({
        a: gesture.start,
        b: wallEndFor(state, gesture.start, planPoint, altKey),
      })
      return gesture
    case 'moveEdge': {
      const room = state.plan.rooms.find((entry) => entry.id === gesture.roomId)
      const corner = room?.points.find((point) => point.id === gesture.pointId)
      if (!corner || state.selection?.id !== gesture.roomId) return CANCELLED
      gesture.travelledPx += vec.distance(previous, current)
      if (gesture.travelledPx < CLICK_TOLERANCE_PX) return gesture
      // The wall moves by as much as the pointer has, in whole grid steps: a wall that is
      // not on the grid (the face of a partition) is not pulled onto it by a touch.
      const pulled = vec.sub(planPoint, gesture.pressedAt)
      const step = altKey
        ? pulled
        : snapToGrid(pulled, pickGridSteps(state.viewport.scale).minor)
      state.moveRoomEdge(
        gesture.roomId,
        gesture.pointId,
        // Only the part across the wall counts; the corner itself slides along its neighbours.
        vec.sub(vec.add(gesture.startedAt, step), corner),
      )
      return gesture
    }
    case 'move': {
      const movable = movableOf(state, gesture.target)
      // Escape or a tool shortcut during the drag let go of what was being moved.
      if (!movable || state.selection?.id !== gesture.target.id)
        return CANCELLED
      // Where the pointer wants it, then nudged so a corner meets a neighbour or the grid.
      const wanted = vec.sub(
        vec.add(planPoint, gesture.grabOffset),
        movable.points[0],
      )
      const moved = movable.points.map((point) => vec.add(point, wanted))
      const offset = snapInPlan(state.plan, state.viewport, moved, {
        disabled: altKey,
        ...movable.exclude,
      })
      const delta = vec.roundPoint(vec.add(wanted, offset))
      if (delta.x !== 0 || delta.y !== 0) movable.move(delta)
      return gesture
    }
    case 'moveOpening':
      if (state.selection?.id !== gesture.openingId) return CANCELLED
      state.dragOpening(
        gesture.openingId,
        planPoint,
        gesture.grabAlong,
        HOST_DRAG_REACH_PX / state.viewport.scale,
      )
      return gesture
    case 'place':
      gesture.travelledPx += vec.distance(previous, current)
      return gesture
    case 'cancelled':
      return gesture
    case 'moveUnderlay': {
      const { underlay } = state.plan
      if (!underlay) return gesture
      // Measured from where the drag began, so rounding does not add up along the way.
      gesture.travelledPx += vec.distance(previous, current)
      const target = vec.add(gesture.origin, vec.sub(planPoint, gesture.start))
      state.moveUnderlay(vec.sub(target, underlay))
      return gesture
    }
  }
}

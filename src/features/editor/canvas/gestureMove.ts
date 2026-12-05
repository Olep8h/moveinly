// How a gesture goes on while its pointer moves.
import {
  alignmentGuides,
  boundingBox,
  itemPolygon,
  pxToMm,
  snapToGrid,
  stackOf,
  vec,
} from '#/domain'
import { CLICK_TOLERANCE_PX } from './gesture'
import { pickGridSteps } from './grid'
import { movableOf } from './picking'
import { snapPoint, wallEndFor } from './placement'
import { middleSnap } from './alignSnap'
import { caughtSides, newlyCaught } from './snapPulse'
import {
  SNAP_TOLERANCE_PX,
  snapInPlanWithTargets,
  snapTargets,
} from './snapping'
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
      const { offset, onTarget } = snapInPlanWithTargets(
        state.plan,
        state.viewport,
        moved,
        { disabled: altKey, ...movable.exclude },
      )
      let delta = vec.roundPoint(vec.add(wanted, offset))
      const dragged =
        gesture.target.kind === 'item'
          ? state.plan.items.find((entry) => entry.id === gesture.target.id)
          : undefined
      if (!dragged) {
        if (delta.x !== 0 || delta.y !== 0) movable.move(delta)
        return gesture
      }
      // Furniture is also pulled to the middle between two walls and to the middle of another
      // piece, and shows the lines it is on. What stands on it moves with it: it is not "another piece".
      const stack = stackOf(state.plan, dragged.id)
      const around = {
        ...state.plan,
        items: state.plan.items.filter((entry) => !stack.has(entry.id)),
      }
      const placed = (by: Point) => ({
        ...dragged,
        x: dragged.x + by.x,
        y: dragged.y + by.y,
      })
      if (!altKey) {
        const pull = middleSnap(
          around,
          placed(delta),
          SNAP_TOLERANCE_PX / state.viewport.scale,
        )
        // A wall or a corner the item has caught holds it: the middle only wins over the grid.
        delta = vec.add(delta, {
          x: onTarget.x ? 0 : pull.x,
          y: onTarget.y ? 0 : pull.y,
        })
      }
      if (delta.x !== 0 || delta.y !== 0) movable.move(delta)
      state.setGuides(altKey ? [] : alignmentGuides(around, placed(delta)))
      // A3: the side that has just caught a wall, a corner or a neighbour pulses once. Only for
      // furniture square to the plan: a turned piece's box is not its side.
      const caught = { x: !altKey && onTarget.x, y: !altKey && onTarget.y }
      const fresh = newlyCaught(gesture.caught ?? caught, caught)
      const box = boundingBox(itemPolygon(placed(delta)))
      if ((fresh.x || fresh.y) && box && dragged.rotation % 90 === 0) {
        const sides = caughtSides(
          box,
          snapTargets(around, movable.exclude),
          fresh,
        )
        if (sides.length > 0)
          state.setSnapPulse({ key: performance.now(), sides })
      }
      return { ...gesture, caught }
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

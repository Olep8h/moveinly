// How a gesture begins, and what the pointer does while nothing is pressed.
import { isLocked, locateOnHost, pxToMm, vec } from '#/domain'
import { HOST_REACH_PX } from './gesture'
import {
  isOnMovableUnderlay,
  movableOf,
  pickAllAt,
  pickAt,
  roomEdgeAt,
} from './picking'
import {
  polygonTargetAt,
  snapPoint,
  tapePointAt,
  wallEndFor,
} from './placement'
import type { Point } from '#/domain'
import type { EditorState } from '../state/editorStore'
import type { Gesture } from './gesture'
import type { WallCursor } from './picking'

/** A second finger turns whatever was happening into pan and pinch. */
export function pinchGesture(state: EditorState): Gesture {
  state.setDraftRect(null)
  state.setDraftWall(null)
  return { kind: 'pan', travelledPx: Infinity, deselectOnClick: false }
}

/**
 * The gesture a press with one pointer begins. `isPan`: the middle button, or Space held.
 * `usesSelectTool` is true when the press took hold of the plan with the Select tool.
 */
export function startGesture(
  state: EditorState,
  press: {
    canvasPoint: Point
    isPan: boolean
    altKey: boolean
    /** The phone's layout (`phoneLayout.ts`): only pieces and rooms, and a tap to select. */
    isPhone?: boolean
  },
): { gesture: Gesture; usesSelectTool: boolean } {
  const planPoint = pxToMm(press.canvasPoint, state.viewport)
  const other = (gesture: Gesture) => ({ gesture, usesSelectTool: false })
  if (press.isPan)
    return other({ kind: 'pan', travelledPx: 0, deselectOnClick: false })
  if (press.isPhone) return other(startPhoneGesture(state, planPoint))
  if (state.tool === 'rect') {
    // The second press of two clicks goes on with what the first began.
    const start =
      state.draftRect?.a ?? snapPoint(state, planPoint, press.altKey)
    state.setDraftRect({
      a: start,
      b: state.draftRect ? snapPoint(state, planPoint, press.altKey) : start,
    })
    return other({ kind: 'draw', start, pressedAt: press.canvasPoint })
  }
  if (state.tool === 'wall') {
    const start =
      state.draftWall?.a ?? wallEndFor(state, null, planPoint, press.altKey)
    state.setDraftWall({
      a: start,
      b: state.draftWall
        ? wallEndFor(state, start, planPoint, press.altKey)
        : start,
    })
    return other({ kind: 'drawWall', start, pressedAt: press.canvasPoint })
  }
  // Points, scale marks, doors and windows are placed with a click.
  if (state.tool !== 'select') return other({ kind: 'place', travelledPx: 0 })

  const taken = (gesture: Gesture) => ({ gesture, usesSelectTool: true })
  const picked = pickAt(state, planPoint)
  if (picked && isLocked(state.plan, picked)) {
    // What is locked can be selected and looked at; a drag on it moves the view, not the thing.
    state.select(picked)
    return taken({ kind: 'pan', travelledPx: 0, deselectOnClick: false })
  }
  const opening =
    picked?.kind === 'opening'
      ? state.plan.openings.find((entry) => entry.id === picked.id)
      : undefined
  const grabbed = opening && locateOnHost(state.plan, opening.host, planPoint)
  const movable = picked && movableOf(state, picked)
  const grabbedEdge =
    picked?.kind === 'room' ? roomEdgeAt(state, picked.id, planPoint) : null
  if (picked && grabbedEdge) {
    // A press on a wall of a room takes hold of that wall, not of the whole room.
    state.select(picked)
    return taken({
      kind: 'moveEdge',
      roomId: picked.id,
      pointId: grabbedEdge.pointId,
      pressedAt: planPoint,
      startedAt: grabbedEdge.start,
      travelledPx: 0,
    })
  }
  if (opening && grabbed) {
    state.select(picked)
    return taken({
      kind: 'moveOpening',
      openingId: opening.id,
      grabAlong: grabbed.along - opening.offset,
    })
  }
  if (picked && movable) {
    state.select(picked)
    return taken({
      kind: 'move',
      target: picked,
      grabOffset: vec.sub(movable.points[0], planPoint),
    })
  }
  if (isOnMovableUnderlay(state, planPoint)) {
    const { x, y } = state.plan.underlay ?? { x: 0, y: 0 }
    return taken({
      kind: 'moveUnderlay',
      origin: { x, y },
      start: planPoint,
      travelledPx: 0,
    })
  }
  return taken({ kind: 'pan', travelledPx: 0, deselectOnClick: true })
}

/**
 * A press on a phone. A tap selects the piece of furniture on top, else the room under it (walls,
 * doors, windows and columns are changed on a computer or a tablet); on nothing, it clears the
 * selection. A first touch never moves anything: only a piece already selected (and not locked)
 * is dragged; everything else pans the view.
 */
export function startPhoneGesture(
  state: EditorState,
  planPoint: Point,
): Gesture {
  const target =
    pickAllAt(state, planPoint).find(
      (entry) => entry.kind === 'item' || entry.kind === 'room',
    ) ?? null
  const isSelected =
    target !== null &&
    state.selection?.kind === target.kind &&
    state.selection.id === target.id
  if (target?.kind === 'item' && isSelected && !isLocked(state.plan, target)) {
    const movable = movableOf(state, target)
    if (movable)
      return {
        kind: 'move',
        target,
        grabOffset: vec.sub(movable.points[0], planPoint),
      }
  }
  return { kind: 'pan', travelledPx: 0, deselectOnClick: false, tap: target }
}

/** With a tool that draws walls or rooms: the draft follows the pointer, or the first point does. */
function followDrawing(
  state: EditorState,
  canvasPoint: Point,
  altKey: boolean,
): boolean {
  const point = pxToMm(canvasPoint, state.viewport)
  if (state.tool === 'rect') {
    const b = snapPoint(state, point, altKey)
    if (state.draftRect) state.setDraftRect({ ...state.draftRect, b })
    else state.setHoverPoint(b)
  } else if (state.tool === 'wall') {
    const start = state.draftWall?.a ?? null
    const b = wallEndFor(state, start, point, altKey)
    if (start) state.setDraftWall({ a: start, b })
    else state.setHoverPoint(b)
  } else if (state.tool === 'polygon') {
    const { point: next } = polygonTargetAt(state, canvasPoint, altKey)
    if (state.draftPolygon) state.setDraftPolygonCursor(next)
    else state.setHoverPoint(next)
  } else return false
  return true
}

/**
 * What the pointer does while nothing is pressed: drafts follow it. Returns the wall of a room
 * it is over when that wall can be dragged (with the Select tool), with the cursor to show; else null.
 */
export function hoverAt(
  state: EditorState,
  canvasPoint: Point,
  altKey: boolean,
): { roomId: string; pointId: string; cursor: WallCursor } | null {
  if (followDrawing(state, canvasPoint, altKey)) return null
  if (state.tool === 'door' || state.tool === 'window') {
    state.hoverOpening(
      pxToMm(canvasPoint, state.viewport),
      HOST_REACH_PX / state.viewport.scale,
    )
  } else if (state.tape?.a && !state.tape.b) {
    state.setTapeCursor(tapePointAt(state, canvasPoint, altKey))
  } else if (state.calibration?.a && !state.calibration.b) {
    state.setCalibrationCursor(pxToMm(canvasPoint, state.viewport))
  } else if (state.tool === 'select' && !state.isPanKeyHeld) {
    // Over a wall of a room the pointer shows that the wall itself can be dragged.
    // (With Space held a press pans: nothing is taken hold of.)
    const point = pxToMm(canvasPoint, state.viewport)
    const picked = pickAt(state, point)
    // A wall of a locked room is not offered: it cannot be dragged.
    const edge =
      picked?.kind === 'room' && !isLocked(state.plan, picked)
        ? roomEdgeAt(state, picked.id, point)
        : null
    return picked && edge
      ? { roomId: picked.id, pointId: edge.pointId, cursor: edge.cursor }
      : null
  }
  return null
}

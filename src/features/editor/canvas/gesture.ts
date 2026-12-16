// What a press on the canvas turns into, from the moment a pointer goes down to the moment it
// is lifted: drawing, moving something, panning, placing a point. The steps of a gesture are
// plain functions over the editor's state (`gestureStart.ts`, `gestureMove.ts`,
// `gestureEnd.ts`); `useCanvasPointer` feeds them the pointer events.
import type { Point } from '#/domain'
import type { Axes } from './snapPulse'
import type { Selection } from '../state/editorStore'

/** A press that moves less than this is a click, not a drag. */
export const CLICK_TOLERANCE_PX = 3
/** A door or window being placed goes to the wall this close to the pointer. */
export const HOST_REACH_PX = 24

export type Gesture =
  | {
      kind: 'pan'
      travelledPx: number
      deselectOnClick: boolean
      /**
       * The phone's layout: what a tap (a press that did not travel) selects; null clears the
       * selection. A drag pans and selects nothing.
       */
      tap?: Selection | null
    }
  /** `pressedAt` (canvas pixels): let go there again it was a click, and a second one ends the shape. */
  | { kind: 'draw'; start: Point; pressedAt: Point }
  | { kind: 'drawWall'; start: Point; pressedAt: Point }
  /** Dragging a wall of a room across itself; the walls facing it in other rooms follow. */
  | {
      kind: 'moveEdge'
      roomId: string
      pointId: string
      /** Where the press was (plan millimetres), and where the start of the edge was then. */
      pressedAt: Point
      startedAt: Point
      /** A press that has not travelled is a click on the room, not a pull on its wall. */
      travelledPx: number
    }
  /** `grabOffset` goes from the grabbed plan point to the anchor of what is moved (see `movableOf`). */
  | {
      kind: 'move'
      target: Selection
      grabOffset: Point
      /** Furniture: the axes the drag holds on a wall, a corner or a neighbour (A3, `snapPulse.ts`). */
      caught?: Axes
    }
  /** `grabAlong` is how far from the opening's near side it was grabbed, along its wall. */
  | { kind: 'moveOpening'; openingId: string; grabAlong: number }
  /** A press with the points tool: it places a corner on release, unless it turns into a drag or a pinch. */
  | { kind: 'place'; travelledPx: number }
  /** The gesture was called off (Escape during a drag); the rest of the press does nothing. */
  | { kind: 'cancelled' }
  /** Dragging the plan image: where it and the pointer were when the drag began (plan millimetres). */
  | { kind: 'moveUnderlay'; origin: Point; start: Point; travelledPx: number }

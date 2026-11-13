import { createStore } from 'zustand/vanilla'
import {
  createEmptyPlan,
  createId,
  createPolygonRoom,
  createRectRoom,
  isSimplePolygon,
  pointsEqual,
  roundPoint,
  setEdgeLength,
  translatePoints,
  zoomAt,
} from '#/domain'
import { rectFromCorners } from '../canvas/roomView'
import type { PlanDocument, Point, Room, Viewport } from '#/domain'

/** Initial zoom: 1 m of the plan takes 100 px. */
export const DEFAULT_SCALE = 0.1

/** A room cannot be drawn or resized below this side length. */
export const MIN_ROOM_SIDE_MM = 200

export type Tool = 'select' | 'rect' | 'polygon'

/** A rectangle being drawn, as two opposite corners in plan millimetres. */
export interface DraftRect {
  a: Point
  b: Point
}

/** A room being drawn corner by corner, in plan millimetres. */
export interface DraftPolygon {
  points: Point[]
  /** Where the next corner would go; null until the pointer moves. */
  cursor: Point | null
  /** Set when finishing was refused because the walls would cross. */
  isInvalid: boolean
}

export interface CanvasSize {
  width: number
  height: number
}

export interface EditorState {
  plan: PlanDocument
  viewport: Viewport
  /** Size of the canvas element in pixels; null until it has been laid out. */
  canvasSize: CanvasSize | null
  tool: Tool
  selectedRoomId: string | null
  draftRect: DraftRect | null
  draftPolygon: DraftPolygon | null

  setTool: (tool: Tool) => void
  setDraftRect: (draft: DraftRect | null) => void
  addDraftPolygonPoint: (point: Point) => void
  setDraftPolygonCursor: (point: Point) => void
  removeLastDraftPolygonPoint: () => void
  /** Turns the polygon draft into a room. Returns its id, or null when the draft is not a valid room yet. */
  finishDraftPolygon: (name: string) => string | null
  /** Drops whatever is being drawn. */
  clearDraft: () => void
  /** Adds a room from two opposite corners. Returns its id, or null when it is too small. */
  addRectRoom: (a: Point, b: Point, name: string) => string | null
  selectRoom: (roomId: string | null) => void
  moveRoom: (roomId: string, delta: Point) => void
  deleteRoom: (roomId: string) => void
  /** Sets the length of the room edge that starts at `pointId`. */
  setRoomEdgeLength: (roomId: string, pointId: string, lengthMm: number) => void
  moveRoomPoint: (roomId: string, pointId: string, position: Point) => void
  /** Adds a corner in the middle of the edge that starts at `pointId`. Returns the new point id. */
  insertRoomPoint: (roomId: string, pointId: string) => string | null
  removeRoomPoint: (roomId: string, pointId: string) => void

  setCanvasSize: (size: CanvasSize) => void
  /** Moves the view by a distance in screen pixels. */
  panBy: (dx: number, dy: number) => void
  /** Zooms around a screen point (the canvas centre by default). */
  zoomBy: (factor: number, anchor?: Point) => void
  resetView: () => void
}

/** The default view: plan origin in the middle of the canvas. */
function defaultViewport(size: CanvasSize | null): Viewport {
  return {
    scale: DEFAULT_SCALE,
    offsetX: size ? size.width / 2 : 0,
    offsetY: size ? size.height / 2 : 0,
  }
}

function centreOf(size: CanvasSize | null): Point {
  return size ? { x: size.width / 2, y: size.height / 2 } : { x: 0, y: 0 }
}

/** Returns a plan with one room replaced, or the same plan when the room does not exist or did not change. */
function updateRoom(
  plan: PlanDocument,
  roomId: string,
  update: (room: Room) => Room,
): PlanDocument {
  const room = plan.rooms.find((candidate) => candidate.id === roomId)
  if (!room) return plan
  const updated = update(room)
  if (updated === room) return plan
  return {
    ...plan,
    rooms: plan.rooms.map((candidate) =>
      candidate === room ? updated : candidate,
    ),
  }
}

/**
 * Replaces the points of a room, unless the new contour is not a valid room
 * (walls crossing, no area), in which case the room is returned unchanged.
 */
function withPoints(room: Room, points: Room['points']): Room {
  return isSimplePolygon(points) ? { ...room, points } : room
}

/** One store per open editor, so nothing is shared between server requests or editor instances. */
export function createEditorStore() {
  return createStore<EditorState>()((set, get) => ({
    plan: createEmptyPlan(),
    viewport: defaultViewport(null),
    canvasSize: null,
    tool: 'select',
    selectedRoomId: null,
    draftRect: null,
    draftPolygon: null,

    setTool: (tool) =>
      set((state) => ({
        tool,
        draftRect: null,
        draftPolygon: null,
        // A drawing tool starts from a clean canvas: no handles of a selected room in the way.
        selectedRoomId: tool === 'select' ? state.selectedRoomId : null,
      })),

    clearDraft: () => set({ draftRect: null, draftPolygon: null }),

    addDraftPolygonPoint: (point) =>
      set((state) => {
        const next = roundPoint(point)
        const points = state.draftPolygon?.points ?? []
        const last = points.at(-1)
        // A double click lands twice on the same spot.
        if (last && pointsEqual(last, next)) return state
        return {
          draftPolygon: {
            points: [...points, next],
            cursor: next,
            isInvalid: false,
          },
        }
      }),

    setDraftPolygonCursor: (point) =>
      set((state) =>
        state.draftPolygon
          ? { draftPolygon: { ...state.draftPolygon, cursor: point } }
          : state,
      ),

    removeLastDraftPolygonPoint: () =>
      set((state) => {
        if (!state.draftPolygon) return state
        const points = state.draftPolygon.points.slice(0, -1)
        return {
          draftPolygon:
            points.length === 0
              ? null
              : { ...state.draftPolygon, points, isInvalid: false },
        }
      }),

    finishDraftPolygon: (name) => {
      const draft = get().draftPolygon
      if (!draft || draft.points.length < 3) return null
      if (!isSimplePolygon(draft.points)) {
        set({ draftPolygon: { ...draft, isInvalid: true } })
        return null
      }

      const room = createPolygonRoom({ points: draft.points, name })
      set((state) => ({
        plan: { ...state.plan, rooms: [...state.plan.rooms, room] },
        selectedRoomId: room.id,
        tool: 'select',
        draftPolygon: null,
      }))
      return room.id
    },

    setDraftRect: (draftRect) => set({ draftRect }),

    addRectRoom: (a, b, name) => {
      const rect = rectFromCorners(a, b)
      if (rect.width < MIN_ROOM_SIDE_MM || rect.depth < MIN_ROOM_SIDE_MM)
        return null

      const room = createRectRoom({ ...rect, name })
      set((state) => ({
        plan: { ...state.plan, rooms: [...state.plan.rooms, room] },
        selectedRoomId: room.id,
        tool: 'select',
        draftRect: null,
      }))
      return room.id
    },

    selectRoom: (roomId) => {
      if (
        roomId !== null &&
        !get().plan.rooms.some((room) => room.id === roomId)
      )
        return
      set({ selectedRoomId: roomId })
    },

    moveRoom: (roomId, delta) =>
      set((state) => ({
        plan: updateRoom(state.plan, roomId, (room) => ({
          ...room,
          points: translatePoints(room.points, delta),
        })),
      })),

    deleteRoom: (roomId) =>
      set((state) => ({
        plan: {
          ...state.plan,
          rooms: state.plan.rooms.filter((room) => room.id !== roomId),
          // Openings hosted on the room's edges go with it.
          openings: state.plan.openings.filter(
            (opening) =>
              !(
                opening.host.kind === 'roomEdge' &&
                opening.host.roomId === roomId
              ),
          ),
        },
        selectedRoomId:
          state.selectedRoomId === roomId ? null : state.selectedRoomId,
      })),

    setRoomEdgeLength: (roomId, pointId, lengthMm) =>
      set((state) => {
        if (!(lengthMm >= MIN_ROOM_SIDE_MM)) return state
        const plan = updateRoom(state.plan, roomId, (room) => {
          const edgeIndex = room.points.findIndex(
            (point) => point.id === pointId,
          )
          if (edgeIndex === -1) return room
          return withPoints(
            room,
            setEdgeLength(room.points, edgeIndex, lengthMm),
          )
        })
        return plan === state.plan ? state : { plan }
      }),

    moveRoomPoint: (roomId, pointId, position) =>
      set((state) => {
        const target = roundPoint(position)
        const plan = updateRoom(state.plan, roomId, (room) => {
          const point = room.points.find(
            (candidate) => candidate.id === pointId,
          )
          if (!point || pointsEqual(point, target)) return room
          return withPoints(
            room,
            room.points.map((candidate) =>
              candidate === point ? { ...candidate, ...target } : candidate,
            ),
          )
        })
        return plan === state.plan ? state : { plan }
      }),

    insertRoomPoint: (roomId, pointId) => {
      const room = get().plan.rooms.find((candidate) => candidate.id === roomId)
      const index =
        room?.points.findIndex((point) => point.id === pointId) ?? -1
      if (!room || index === -1) return null

      const start = room.points[index]
      const end = room.points[(index + 1) % room.points.length]
      const middle = roundPoint({
        x: (start.x + end.x) / 2,
        y: (start.y + end.y) / 2,
      })
      const inserted = { id: createId(), ...middle }
      set((state) => ({
        plan: updateRoom(state.plan, roomId, (current) => ({
          ...current,
          points: [
            ...current.points.slice(0, index + 1),
            inserted,
            ...current.points.slice(index + 1),
          ],
        })),
      }))
      return inserted.id
    },

    removeRoomPoint: (roomId, pointId) =>
      set((state) => {
        const plan = updateRoom(state.plan, roomId, (room) => {
          if (
            room.points.length <= 3 ||
            !room.points.some((point) => point.id === pointId)
          ) {
            return room
          }
          return withPoints(
            room,
            room.points.filter((point) => point.id !== pointId),
          )
        })
        if (plan === state.plan) return state
        // Openings on the removed corner's edge have lost their host.
        const openings = plan.openings.filter(
          (opening) =>
            !(
              opening.host.kind === 'roomEdge' &&
              opening.host.roomId === roomId &&
              opening.host.pointId === pointId
            ),
        )
        return { plan: { ...plan, openings } }
      }),

    setCanvasSize: (size) =>
      set((state) => {
        if (!(size.width > 0) || !(size.height > 0)) return state
        // Centre the view on first layout only; later resizes must not move the plan.
        return state.canvasSize === null
          ? { canvasSize: size, viewport: defaultViewport(size) }
          : { canvasSize: size }
      }),

    panBy: (dx, dy) =>
      set((state) => ({
        viewport: {
          ...state.viewport,
          offsetX: state.viewport.offsetX + dx,
          offsetY: state.viewport.offsetY + dy,
        },
      })),

    zoomBy: (factor, anchor) =>
      set((state) => ({
        viewport: zoomAt(
          state.viewport,
          anchor ?? centreOf(state.canvasSize),
          factor,
        ),
      })),

    resetView: () =>
      set((state) => ({ viewport: defaultViewport(state.canvasSize) })),
  }))
}

export type EditorStore = ReturnType<typeof createEditorStore>

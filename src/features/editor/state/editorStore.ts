import { createStore } from 'zustand/vanilla'
import {
  createEmptyPlan,
  createRectRoom,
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

export type Tool = 'select' | 'rect'

/** A rectangle being drawn, as two opposite corners in plan millimetres. */
export interface DraftRect {
  a: Point
  b: Point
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

  setTool: (tool: Tool) => void
  setDraftRect: (draft: DraftRect | null) => void
  /** Adds a room from two opposite corners. Returns its id, or null when it is too small. */
  addRectRoom: (a: Point, b: Point, name: string) => string | null
  selectRoom: (roomId: string | null) => void
  moveRoom: (roomId: string, delta: Point) => void
  deleteRoom: (roomId: string) => void
  /** Sets the length of the room edge that starts at `pointId`. */
  setRoomEdgeLength: (roomId: string, pointId: string, lengthMm: number) => void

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

/** One store per open editor, so nothing is shared between server requests or editor instances. */
export function createEditorStore() {
  return createStore<EditorState>()((set, get) => ({
    plan: createEmptyPlan(),
    viewport: defaultViewport(null),
    canvasSize: null,
    tool: 'select',
    selectedRoomId: null,
    draftRect: null,

    setTool: (tool) => set({ tool, draftRect: null }),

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
          return {
            ...room,
            points: setEdgeLength(room.points, edgeIndex, lengthMm),
          }
        })
        return plan === state.plan ? state : { plan }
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

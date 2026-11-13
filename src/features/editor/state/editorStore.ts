import { createStore } from 'zustand/vanilla'
import {
  calibrateUnderlay,
  createEmptyPlan,
  createId,
  createPolygonRoom,
  createRectRoom,
  createWall,
  isSimplePolygon,
  placeUnderlay,
  underlayBounds,
  pointsEqual,
  resizeWall,
  roundPoint,
  setEdgeLength,
  translatePoints,
  wallCentreLength,
  zoomAt,
} from '#/domain'
import { rectFromCorners } from '../canvas/roomView'
import { createMemoryImageStore } from '../underlay/imageStore'
import type {
  PlanDocument,
  Point,
  Room,
  Underlay,
  Viewport,
  Wall,
} from '#/domain'
import type {
  ImageRejection,
  StoredImage,
  UnderlayImageStore,
} from '../underlay/imageStore'

/** Initial zoom: 1 m of the plan takes 100 px. */
export const DEFAULT_SCALE = 0.1

/** A rectangle drawn with the Room tool needs sides at least this long (anything less is a stray click). */
export const MIN_ROOM_SIDE_MM = 200
/** Range for a wall length typed by the user: from a 1 cm jog to 100 m. */
export const MIN_EDGE_LENGTH_MM = 10
export const MAX_EDGE_LENGTH_MM = 100_000

/** A free wall shorter than this is a stray click, not a wall. */
export const MIN_WALL_LENGTH_MM = 100
/** Range for the thickness of a free wall: from a glass screen to a massive load-bearing wall. */
export const MIN_WALL_THICKNESS_MM = 20
export const MAX_WALL_THICKNESS_MM = 1000

export type Tool = 'select' | 'rect' | 'polygon' | 'wall' | 'calibrate'

/** What is selected on the plan: one thing at a time. */
export interface Selection {
  kind: 'room' | 'wall'
  id: string
}

/** A free wall being drawn, as the two ends of its centre line in plan millimetres. */
export interface DraftWall {
  a: Point
  b: Point
}

/** A newly added plan image fills this share of the view. */
const UNDERLAY_VIEW_SHARE = 0.8
/** Size given to a plan image added before the canvas has been laid out, in millimetres. */
const UNDERLAY_FALLBACK_SIZE_MM = 10_000
const MIN_UNDERLAY_OPACITY = 0.1
/** A plan image narrower than half a metre or wider than 500 m is a mistake, not a floor plan. */
const MIN_UNDERLAY_WIDTH_MM = 500
const MAX_UNDERLAY_WIDTH_MM = 500_000

function isUsableWidth(widthMm: number): boolean {
  return widthMm >= MIN_UNDERLAY_WIDTH_MM && widthMm <= MAX_UNDERLAY_WIDTH_MM
}

/**
 * Measuring a known distance on the plan image: two marked points (plan millimetres),
 * and where the pointer is while the second one is being placed.
 */
export interface Calibration {
  a: Point | null
  b: Point | null
  cursor: Point | null
}

const EMPTY_CALIBRATION: Calibration = { a: null, b: null, cursor: null }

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
  /** How many rooms have been created so far; used to number new ones without repeats. */
  roomsCreated: number
  /** Space is held: dragging pans whatever the tool. */
  isPanKeyHeld: boolean
  /** The image behind the plan document's `underlay`, once it has been added. */
  underlayImage: StoredImage | null
  /** Why the last image the user tried to add was refused. */
  underlayError: ImageRejection | null
  /** Present while the calibrate tool is active. */
  calibration: Calibration | null

  /** Adds or replaces the plan image. Resolves to false when the file was refused (see `underlayError`). */
  addUnderlayFile: (file: File) => Promise<boolean>
  removeUnderlay: () => Promise<void>
  setUnderlayOpacity: (opacity: number) => void
  setUnderlayLocked: (locked: boolean) => void
  /** Moves the plan image; ignored while it is locked. */
  moveUnderlay: (delta: Point) => void
  addCalibrationPoint: (point: Point) => void
  setCalibrationCursor: (point: Point) => void
  /** Rescales the plan image so the two marked points are `realLengthMm` apart. */
  applyCalibration: (realLengthMm: number) => boolean
  /** Sets the scale from the real width of the whole image. A keyboard alternative to marking two points. */
  setUnderlayWidth: (widthMm: number) => boolean
  /** The browser could not draw the image: drop it and say so. */
  markUnderlayUnreadable: () => Promise<void>
  setPanKeyHeld: (held: boolean) => void
  tool: Tool
  selection: Selection | null
  /** The id of the selected room; null when nothing or something else is selected. */
  selectedRoomId: string | null
  draftWall: DraftWall | null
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
  /** Selects one thing on the plan, or nothing. A selection that does not exist is ignored. */
  select: (selection: Selection | null) => void
  selectRoom: (roomId: string | null) => void
  /** Deletes whatever is selected. */
  deleteSelection: () => void
  setDraftWall: (draft: DraftWall | null) => void
  /** Adds a free wall between two points. Returns its id, or null when it is too short. */
  addWall: (a: Point, b: Point) => string | null
  moveWall: (wallId: string, delta: Point) => void
  moveWallEnd: (wallId: string, end: 'a' | 'b', position: Point) => void
  /** Sets the length of a wall by moving its end `b`. */
  setWallLength: (wallId: string, lengthMm: number) => boolean
  setWallThickness: (wallId: string, thicknessMm: number) => boolean
  deleteWall: (wallId: string) => void
  moveRoom: (roomId: string, delta: Point) => void
  deleteRoom: (roomId: string) => void
  /** Sets the length of the room edge that starts at `pointId`. */
  setRoomEdgeLength: (
    roomId: string,
    pointId: string,
    lengthMm: number,
  ) => boolean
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

/** Returns a plan with one free wall replaced, or the same plan when it does not exist or did not change. */
function updateWall(
  plan: PlanDocument,
  wallId: string,
  update: (wall: Wall) => Wall,
): PlanDocument {
  const wall = plan.walls.find((candidate) => candidate.id === wallId)
  if (!wall) return plan
  const updated = update(wall)
  if (updated === wall) return plan
  return {
    ...plan,
    walls: plan.walls.map((candidate) =>
      candidate === wall ? updated : candidate,
    ),
  }
}

/** The two state fields that describe the selection, kept in step. */
function selected(selection: Selection | null) {
  return {
    selection,
    selectedRoomId: selection?.kind === 'room' ? selection.id : null,
  }
}

function selectionExists(plan: PlanDocument, selection: Selection): boolean {
  const collection = selection.kind === 'room' ? plan.rooms : plan.walls
  return collection.some((entry) => entry.id === selection.id)
}

/**
 * Replaces the points of a room, unless the new contour is not a valid room
 * (walls crossing, no area), in which case the room is returned unchanged.
 */
function withPoints(room: Room, points: Room['points']): Room {
  return isSimplePolygon(points) ? { ...room, points } : room
}

/** One store per open editor, so nothing is shared between server requests or editor instances. */
export function createEditorStore(
  options: { images?: UnderlayImageStore } = {},
) {
  const images = options.images ?? createMemoryImageStore()
  /** Bumped by every add and remove, so a slow add can tell it has been overtaken. */
  let underlayRequest = 0

  return createStore<EditorState>()((set, get) => {
    /** Applies a change to the plan image, if there is one. */
    const updateUnderlay = (update: (underlay: Underlay) => Underlay) =>
      set((state) => {
        const { underlay } = state.plan
        return underlay
          ? { plan: { ...state.plan, underlay: update(underlay) } }
          : state
      })

    return {
      underlayImage: null,
      underlayError: null,
      calibration: null,

      addUnderlayFile: async (file) => {
        const request = ++underlayRequest
        const result = await images.add(file)
        // A newer add or a remove happened while this file was loading: this one lost.
        if (request !== underlayRequest) {
          if (result.ok) await images.remove(result.image.id)
          return false
        }
        if (!result.ok) {
          set({ underlayError: result.reason })
          return false
        }

        const previous = get().underlayImage
        set((state) => {
          const size = state.canvasSize
          const { scale } = state.viewport
          const centre = size
            ? {
                x: (size.width / 2 - state.viewport.offsetX) / scale,
                y: (size.height / 2 - state.viewport.offsetY) / scale,
              }
            : { x: 0, y: 0 }
          const placed = placeUnderlay({
            imageId: result.image.id,
            image: result.image,
            centre,
            maxWidthMm: size
              ? (size.width / scale) * UNDERLAY_VIEW_SHARE
              : UNDERLAY_FALLBACK_SIZE_MM,
            maxHeightMm: size
              ? (size.height / scale) * UNDERLAY_VIEW_SHARE
              : UNDERLAY_FALLBACK_SIZE_MM,
          })
          // A replacement keeps how the user likes to see the image.
          const opacity = state.plan.underlay?.opacity ?? placed.opacity
          return {
            plan: { ...state.plan, underlay: { ...placed, opacity } },
            underlayImage: result.image,
            underlayError: null,
            calibration: state.tool === 'calibrate' ? EMPTY_CALIBRATION : null,
          }
        })
        if (previous) await images.remove(previous.id)
        return true
      },

      removeUnderlay: async () => {
        // Also cancels an add that is still loading.
        underlayRequest += 1
        const image = get().underlayImage
        set((state) => {
          const { underlay: _removed, ...plan } = state.plan
          return {
            plan,
            underlayImage: null,
            underlayError: null,
            calibration: null,
            tool: state.tool === 'calibrate' ? 'select' : state.tool,
          }
        })
        if (image) await images.remove(image.id)
      },

      setUnderlayOpacity: (opacity) => {
        if (!Number.isFinite(opacity)) return
        updateUnderlay((underlay) => ({
          ...underlay,
          opacity: Math.min(1, Math.max(MIN_UNDERLAY_OPACITY, opacity)),
        }))
      },

      setUnderlayLocked: (locked) =>
        updateUnderlay((underlay) => ({ ...underlay, locked })),

      moveUnderlay: (delta) =>
        updateUnderlay((underlay) => {
          if (underlay.locked) return underlay
          const moved = roundPoint({
            x: underlay.x + delta.x,
            y: underlay.y + delta.y,
          })
          return { ...underlay, ...moved }
        }),

      addCalibrationPoint: (point) =>
        set((state) => {
          const { calibration } = state
          if (!calibration) return state
          // The first click, or a third one that starts the measurement over.
          if (calibration.a === null || calibration.b !== null) {
            return { calibration: { a: point, b: null, cursor: point } }
          }
          if (pointsEqual(calibration.a, point)) return state
          return { calibration: { ...calibration, b: point, cursor: point } }
        }),

      setCalibrationCursor: (point) =>
        set((state) =>
          state.calibration
            ? { calibration: { ...state.calibration, cursor: point } }
            : state,
        ),

      applyCalibration: (realLengthMm) => {
        const { calibration, plan, underlayImage } = get()
        if (
          !plan.underlay ||
          !underlayImage ||
          !calibration?.a ||
          !calibration.b
        )
          return false
        const underlay = calibrateUnderlay(
          plan.underlay,
          calibration.a,
          calibration.b,
          realLengthMm,
        )
        // A slip (two marks almost on top of each other) must not blow the image up beyond use.
        if (
          !underlay ||
          !isUsableWidth(underlayImage.width * underlay.mmPerPixel)
        )
          return false
        set({ plan: { ...plan, underlay }, calibration: null, tool: 'select' })
        return true
      },

      setUnderlayWidth: (widthMm) => {
        const { plan, underlayImage } = get()
        if (!plan.underlay || !underlayImage || !isUsableWidth(widthMm))
          return false
        const bounds = underlayBounds(plan.underlay, underlayImage)
        const mmPerPixel = widthMm / underlayImage.width
        // Scale around the centre, so the image stays where the user is looking.
        const centre = {
          x: bounds.x + bounds.width / 2,
          y: bounds.y + bounds.height / 2,
        }
        const topLeft = roundPoint({
          x: centre.x - widthMm / 2,
          y: centre.y - (underlayImage.height * mmPerPixel) / 2,
        })
        set({
          plan: {
            ...plan,
            underlay: {
              ...plan.underlay,
              ...topLeft,
              mmPerPixel,
              locked: true,
            },
          },
        })
        return true
      },

      markUnderlayUnreadable: async () => {
        await get().removeUnderlay()
        set({ underlayError: 'unreadable' })
      },

      plan: createEmptyPlan(),
      viewport: defaultViewport(null),
      canvasSize: null,
      roomsCreated: 0,
      isPanKeyHeld: false,

      setPanKeyHeld: (isPanKeyHeld) => set({ isPanKeyHeld }),
      tool: 'select',
      selection: null,
      selectedRoomId: null,
      draftWall: null,
      draftRect: null,
      draftPolygon: null,

      setTool: (tool) =>
        set((state) => {
          // Choosing the active tool again must not throw away what is being drawn.
          if (tool === state.tool) return state
          // There is nothing to calibrate without a plan image.
          if (tool === 'calibrate' && !state.plan.underlay) return state
          return {
            tool,
            draftRect: null,
            draftPolygon: null,
            draftWall: null,
            calibration: tool === 'calibrate' ? EMPTY_CALIBRATION : null,
            // A drawing tool starts from a clean canvas: no handles of a selection in the way.
            ...selected(tool === 'select' ? state.selection : null),
          }
        }),

      clearDraft: () =>
        set((state) => ({
          draftRect: null,
          draftPolygon: null,
          draftWall: null,
          calibration: state.calibration ? EMPTY_CALIBRATION : null,
        })),

      addDraftPolygonPoint: (point) =>
        set((state) => {
          const next = roundPoint(point)
          const points = state.draftPolygon?.points ?? []
          // A corner cannot sit on another one (a double click, or a click on the first corner too early).
          if (points.some((existing) => pointsEqual(existing, next)))
            return state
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
          ...selected({ kind: 'room', id: room.id }),
          roomsCreated: state.roomsCreated + 1,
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
          ...selected({ kind: 'room', id: room.id }),
          roomsCreated: state.roomsCreated + 1,
          tool: 'select',
          draftRect: null,
        }))
        return room.id
      },

      select: (selection) => {
        if (selection !== null && !selectionExists(get().plan, selection))
          return
        set(selected(selection))
      },

      selectRoom: (roomId) =>
        get().select(roomId === null ? null : { kind: 'room', id: roomId }),

      deleteSelection: () => {
        const { selection, deleteRoom, deleteWall } = get()
        if (selection?.kind === 'room') deleteRoom(selection.id)
        else if (selection?.kind === 'wall') deleteWall(selection.id)
      },

      setDraftWall: (draftWall) => set({ draftWall }),

      addWall: (a, b) => {
        const wall = createWall({ a, b })
        if (wallCentreLength(wall) < MIN_WALL_LENGTH_MM) return null
        set((state) => ({
          plan: { ...state.plan, walls: [...state.plan.walls, wall] },
          ...selected({ kind: 'wall', id: wall.id }),
          tool: 'select',
          draftWall: null,
        }))
        return wall.id
      },

      moveWall: (wallId, delta) =>
        set((state) => ({
          plan: updateWall(state.plan, wallId, (wall) => ({
            ...wall,
            a: roundPoint({ x: wall.a.x + delta.x, y: wall.a.y + delta.y }),
            b: roundPoint({ x: wall.b.x + delta.x, y: wall.b.y + delta.y }),
          })),
        })),

      moveWallEnd: (wallId, end, position) =>
        set((state) => ({
          plan: updateWall(state.plan, wallId, (wall) => {
            const moved = { ...wall, [end]: roundPoint(position) }
            // An end dragged onto the other one would leave no wall.
            return wallCentreLength(moved) < MIN_WALL_LENGTH_MM ? wall : moved
          }),
        })),

      setWallLength: (wallId, lengthMm) => {
        if (!(lengthMm >= MIN_WALL_LENGTH_MM && lengthMm <= MAX_EDGE_LENGTH_MM))
          return false
        const { plan } = get()
        if (!plan.walls.some((wall) => wall.id === wallId)) return false
        set({
          plan: updateWall(plan, wallId, (wall) => resizeWall(wall, lengthMm)),
        })
        return true
      },

      setWallThickness: (wallId, thicknessMm) => {
        if (
          !Number.isInteger(thicknessMm) ||
          thicknessMm < MIN_WALL_THICKNESS_MM ||
          thicknessMm > MAX_WALL_THICKNESS_MM
        )
          return false
        const { plan } = get()
        if (!plan.walls.some((wall) => wall.id === wallId)) return false
        set({
          plan: updateWall(plan, wallId, (wall) => ({
            ...wall,
            thickness: thicknessMm,
          })),
        })
        return true
      },

      deleteWall: (wallId) =>
        set((state) => ({
          plan: {
            ...state.plan,
            walls: state.plan.walls.filter((wall) => wall.id !== wallId),
            // Openings hosted on the wall go with it.
            openings: state.plan.openings.filter(
              (opening) =>
                !(
                  opening.host.kind === 'wall' && opening.host.wallId === wallId
                ),
            ),
          },
          ...(state.selection?.kind === 'wall' && state.selection.id === wallId
            ? selected(null)
            : {}),
        })),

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
          ...(state.selectedRoomId === roomId ? selected(null) : {}),
        })),

      setRoomEdgeLength: (roomId, pointId, lengthMm) => {
        if (!(lengthMm >= MIN_EDGE_LENGTH_MM && lengthMm <= MAX_EDGE_LENGTH_MM))
          return false
        const { plan } = get()
        const room = plan.rooms.find((candidate) => candidate.id === roomId)
        const edgeIndex =
          room?.points.findIndex((point) => point.id === pointId) ?? -1
        if (!room || edgeIndex === -1) return false

        const points = setEdgeLength(room.points, edgeIndex, lengthMm)
        const isUnchanged = points.every((point, index) =>
          pointsEqual(point, room.points[index]),
        )
        if (isUnchanged) return true
        // The new length must leave a valid room (it can make walls cross on a shaped room).
        if (!isSimplePolygon(points)) return false

        set({
          plan: updateRoom(plan, roomId, (current) => ({ ...current, points })),
        })
        return true
      },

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
        const room = get().plan.rooms.find(
          (candidate) => candidate.id === roomId,
        )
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
    }
  })
}

export type EditorStore = ReturnType<typeof createEditorStore>

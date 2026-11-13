import { createStore } from 'zustand/vanilla'
import {
  DEFAULT_DOOR,
  DEFAULT_WINDOW,
  calibrateUnderlay,
  clampOpeningOffset,
  collidingItemIds,
  createItem,
  boundingBox,
  itemPolygon,
  normalizeRotation,
  snapToGrid,
  createOpening,
  findOpeningHostAt,
  inwardSwing,
  isOpeningSpanFree,
  locateOnHost,
  openingHostLine,
  reconcileOpenings,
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
  signedArea,
  translatePoints,
  wallCentreLength,
  zoomAt,
} from '#/domain'
import { pickGridSteps } from '../canvas/grid'
import { rectFromCorners } from '../canvas/roomView'
import { createMemoryImageStore } from '../underlay/imageStore'
import { createHistory } from './history'
import type {
  Item,
  Opening,
  OpeningHost,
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

/** Range for the width, depth and height of a furniture item. */
export const MIN_ITEM_SIZE_MM = 10
export const MAX_ITEM_SIZE_MM = 10_000
const MAX_ITEM_NAME_LENGTH = 80
/** Degrees an item turns per key press, and the notch its rotate handle snaps to. */
export const ITEM_ROTATION_STEP_DEG = 15
/** Gap left between a new item and the one it would otherwise land on. */
const ITEM_PLACEMENT_GAP_MM = 100

/** What a new furniture item starts as (see `items/presets.ts`). */
export interface ItemTemplate {
  kind: string
  name: string
  width: number
  depth: number
  height: number
  color: string
}

/** Range for the size of a door or window. */
export const MIN_OPENING_WIDTH_MM = 300
export const MAX_OPENING_WIDTH_MM = 5000
export const MIN_OPENING_HEIGHT_MM = 300

export type Tool =
  'select' | 'rect' | 'polygon' | 'wall' | 'door' | 'window' | 'calibrate'

/** Where the door or window being placed would go, for the wall under the pointer. */
export interface DraftOpening {
  type: Opening['type']
  host: OpeningHost
  offset: number
  width: number
  /** False when another opening is in the way: clicking will not place it. */
  isFree: boolean
}

/**
 * Why the last edit was refused, when the reason is not obvious from the plan.
 * Shown as a hint; cleared by the next change to the plan, the selection or the tool.
 */
export type Notice =
  /** A corner cannot be added in the middle of a door or window. */
  | 'opening-in-the-way'
  /** A corner cannot be removed while a wall that meets in it has a door or window. */
  | 'corner-has-opening'
  /** The wall chosen for a door or window is too short, or full. */
  | 'no-room-for-opening'

/** Step of the search for a free place for an opening placed from the keyboard. */
const FREE_SPOT_STEP_MM = 50

/** What is selected on the plan: one thing at a time. */
export interface Selection {
  kind: 'room' | 'wall' | 'opening' | 'item'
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

  /** True when there is a change to take back, or one to bring back. */
  canUndo: boolean
  canRedo: boolean
  /**
   * Takes back the last change to rooms, walls, openings and furniture.
   * The plan image is not part of the history: it is set up once, and its file is not kept after removal.
   */
  undo: () => void
  redo: () => void
  /** Everything changed until `endHistoryGroup` is one undo step: a drag, a held arrow key. */
  beginHistoryGroup: () => void
  endHistoryGroup: () => void
  setPanKeyHeld: (held: boolean) => void
  tool: Tool
  selection: Selection | null
  notice: Notice | null
  /** The id of the selected room; null when nothing or something else is selected. */
  selectedRoomId: string | null
  draftWall: DraftWall | null
  draftOpening: DraftOpening | null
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
  /** Selects the next (1) or previous (-1) thing on the plan: rooms, walls, openings, then items. */
  selectNext: (direction: 1 | -1) => void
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

  /** Shows where the active door or window tool would put an opening for a pointer position; null hides it. */
  hoverOpening: (point: Point | null, toleranceMm: number) => void
  /** Places a door or window (by the active tool) in the wall at a plan point. Returns its id, or null. */
  /** With `findFreeSpot` a taken place is not a refusal: the nearest free place on the same wall is used. */
  placeOpening: (
    point: Point,
    toleranceMm: number,
    findFreeSpot?: boolean,
  ) => string | null
  /**
   * Moves an opening to follow the pointer: along its wall, or onto another wall the pointer is over.
   * `grabAlong` is how far from the opening's near side it was grabbed.
   */
  dragOpening: (
    openingId: string,
    point: Point,
    grabAlong: number,
    toleranceMm: number,
  ) => void
  /** Moves an opening along its wall by a distance, stopping at the ends. */
  nudgeOpening: (openingId: string, deltaMm: number) => void
  setOpeningOffset: (openingId: string, offsetMm: number) => boolean
  /** Changes the size of an opening; `offsetMm`, when given, also sets its exact position. */
  setOpeningSize: (
    openingId: string,
    size: { width?: number; height?: number; sillHeight?: number },
    offsetMm?: number,
  ) => boolean
  flipDoor: (openingId: string, what: 'hinge' | 'swing') => void
  deleteOpening: (openingId: string) => void

  /** Items that overlap a wall or another item, kept up to date with the plan. */
  collidingItemIds: ReadonlySet<string>
  /** Adds a furniture item in the middle of the view, or beside what already stands there. Returns its id. */
  addItem: (template: ItemTemplate) => string
  /** Adds a copy of an item next to it. Returns the id of the copy. */
  duplicateItem: (itemId: string) => string | null
  moveItem: (itemId: string, delta: Point) => void
  /** Turns an item by an angle in degrees, clockwise on screen. */
  rotateItem: (itemId: string, deltaDegrees: number) => void
  setItemRotation: (itemId: string, degrees: number) => boolean
  setItemSize: (
    itemId: string,
    size: {
      width?: number
      depth?: number
      height?: number
      elevation?: number
    },
  ) => boolean
  renameItem: (itemId: string, name: string) => void
  deleteItem: (itemId: string) => void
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
  const collections = {
    room: plan.rooms,
    wall: plan.walls,
    opening: plan.openings,
    item: plan.items,
  }
  return collections[selection.kind].some((entry) => entry.id === selection.id)
}

/** The selection after a change to the plan: cleared when what was selected is gone. */
function keptSelection(plan: PlanDocument, selection: Selection | null) {
  return selected(
    selection && selectionExists(plan, selection) ? selection : null,
  )
}

/** Returns a plan with one opening replaced, or the same plan when it does not exist or did not change. */
function updateOpening(
  plan: PlanDocument,
  openingId: string,
  update: (opening: Opening) => Opening,
): PlanDocument {
  const opening = plan.openings.find((candidate) => candidate.id === openingId)
  if (!opening) return plan
  const updated = update(opening)
  if (updated === opening) return plan
  return {
    ...plan,
    openings: plan.openings.map((candidate) =>
      candidate === opening ? updated : candidate,
    ),
  }
}

/** Returns a plan with one item replaced, or the same plan when it does not exist or did not change. */
function updateItem(
  plan: PlanDocument,
  itemId: string,
  update: (item: Item) => Item,
): PlanDocument {
  const item = plan.items.find((candidate) => candidate.id === itemId)
  if (!item) return plan
  const updated = update(item)
  if (updated === item) return plan
  return {
    ...plan,
    items: plan.items.map((candidate) =>
      candidate === item ? updated : candidate,
    ),
  }
}

/**
 * Adds an item to the plan. If it would land on a wall or another item, it is moved to the right,
 * one item width at a time, until it stands free (or a few tries have failed).
 */
function withPlacedItem(plan: PlanDocument, item: Item): PlanDocument {
  const box = boundingBox(itemPolygon(item))
  const step = (box ? box.maxX - box.minX : item.width) + ITEM_PLACEMENT_GAP_MM
  for (let attempt = 0; attempt < 12; attempt++) {
    const candidate = { ...item, x: Math.round(item.x + attempt * step) }
    const placed = { ...plan, items: [...plan.items, candidate] }
    if (!collidingItemIds(placed).has(item.id)) return placed
  }
  return { ...plan, items: [...plan.items, item] }
}

/** True when two plans are the same apart from the plan image, which is not part of the undo history. */
function differOnlyInUnderlay(a: PlanDocument, b: PlanDocument): boolean {
  // Entry by entry: an action that rebuilt a list without changing it is not a step to undo.
  const sameEntries = <T>(x: ReadonlyArray<T>, y: ReadonlyArray<T>) =>
    x === y || (x.length === y.length && x.every((entry, i) => entry === y[i]))
  return (
    sameEntries(a.rooms, b.rooms) &&
    sameEntries(a.walls, b.walls) &&
    sameEntries(a.openings, b.openings) &&
    sameEntries(a.items, b.items) &&
    a.ceilingHeight === b.ceilingHeight &&
    a.wallThickness === b.wallThickness
  )
}

function sameIds(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  return a.size === b.size && [...a].every((id) => b.has(id))
}

/** Where a new opening of this type would go for a pointer position; null away from walls or on a wall too short. */
function openingPlacement(
  plan: PlanDocument,
  type: Opening['type'],
  point: Point,
  toleranceMm: number,
): DraftOpening | null {
  const hit = findOpeningHostAt(plan, point, toleranceMm)
  if (!hit) return null
  const { width } = type === 'door' ? DEFAULT_DOOR : DEFAULT_WINDOW
  // Centred on the pointer, pulled back inside the wall near its ends.
  const offset = clampOpeningOffset(
    hit.line.length,
    width,
    hit.along - width / 2,
  )
  if (offset === null) return null
  return {
    type,
    host: hit.host,
    offset,
    width,
    isFree: isOpeningSpanFree(plan, hit.host, offset, width),
  }
}

function isRoomEdgeHost(
  host: OpeningHost,
  roomId: string,
  pointId: string,
): boolean {
  return (
    host.kind === 'roomEdge' &&
    host.roomId === roomId &&
    host.pointId === pointId
  )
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
  const history = createHistory<PlanDocument>()
  /** Set while undo or redo puts a plan back, so that the step is not recorded as a new change. */
  let isRestoring = false

  const store = createStore<EditorState>()((set, get) => {
    /** Applies a change to the plan image, if there is one. */
    const updateUnderlay = (update: (underlay: Underlay) => Underlay) =>
      set((state) => {
        const { underlay } = state.plan
        return underlay
          ? { plan: { ...state.plan, underlay: update(underlay) } }
          : state
      })

    /** Puts back a plan from the history. The plan image stays as it is now. */
    const restore = (snapshot: PlanDocument | undefined) => {
      if (snapshot === undefined) return
      isRestoring = true
      try {
        set((state) => {
          const { underlay: _then, ...rest } = snapshot
          const plan: PlanDocument = state.plan.underlay
            ? { ...rest, underlay: state.plan.underlay }
            : rest
          return {
            plan,
            ...keptSelection(plan, state.selection),
            draftRect: null,
            draftPolygon: null,
            draftWall: null,
            draftOpening: null,
            notice: null,
            canUndo: history.canUndo,
            canRedo: history.canRedo,
          }
        })
      } finally {
        isRestoring = false
      }
    }

    return {
      underlayImage: null,
      underlayError: null,
      calibration: null,

      canUndo: false,
      canRedo: false,
      undo: () => restore(history.undo(get().plan)),
      redo: () => restore(history.redo(get().plan)),
      beginHistoryGroup: () => history.beginGroup(),
      endHistoryGroup: () => history.endGroup(),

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
      notice: null,
      selectedRoomId: null,
      draftWall: null,
      draftOpening: null,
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
            draftOpening: null,
            notice: null,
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
          draftOpening: null,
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
        const { plan, tool } = get()
        if (selection !== null && !selectionExists(plan, selection)) return
        set({
          ...selected(selection),
          notice: null,
          // Picking something (from a list, say) while a drawing tool is active ends the drawing.
          ...(selection !== null && tool !== 'select'
            ? {
                tool: 'select' as const,
                draftRect: null,
                draftPolygon: null,
                draftWall: null,
                draftOpening: null,
                calibration: null,
              }
            : {}),
        })
      },

      selectNext: (direction) => {
        const { plan, selection, select } = get()
        const all: Selection[] = [
          ...plan.rooms.map((room) => ({ kind: 'room' as const, id: room.id })),
          ...plan.walls.map((wall) => ({ kind: 'wall' as const, id: wall.id })),
          ...plan.openings.map((opening) => ({
            kind: 'opening' as const,
            id: opening.id,
          })),
          ...plan.items.map((item) => ({ kind: 'item' as const, id: item.id })),
        ]
        if (all.length === 0) return
        const current = all.findIndex(
          (entry) =>
            entry.kind === selection?.kind && entry.id === selection.id,
        )
        // From nothing, forward starts at the first thing and backward at the last.
        const start = current === -1 && direction === -1 ? 0 : current
        select(all[(start + direction + all.length) % all.length])
      },

      selectRoom: (roomId) =>
        get().select(roomId === null ? null : { kind: 'room', id: roomId }),

      deleteSelection: () => {
        const { selection, deleteRoom, deleteWall, deleteOpening } = get()
        if (selection?.kind === 'room') deleteRoom(selection.id)
        else if (selection?.kind === 'wall') deleteWall(selection.id)
        else if (selection?.kind === 'opening') deleteOpening(selection.id)
        else if (selection?.kind === 'item') get().deleteItem(selection.id)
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
        set((state) => {
          const plan = updateWall(state.plan, wallId, (wall) => {
            const moved = { ...wall, [end]: roundPoint(position) }
            // An end dragged onto the other one would leave no wall.
            return wallCentreLength(moved) < MIN_WALL_LENGTH_MM ? wall : moved
          })
          // The wall must stay long enough for its doors and windows.
          const fitted = reconcileOpenings(plan, state.plan)
          return fitted ? { plan: fitted } : state
        }),

      setWallLength: (wallId, lengthMm) => {
        if (!(lengthMm >= MIN_WALL_LENGTH_MM && lengthMm <= MAX_EDGE_LENGTH_MM))
          return false
        const { plan } = get()
        if (!plan.walls.some((wall) => wall.id === wallId)) return false
        const fitted = reconcileOpenings(
          updateWall(plan, wallId, (wall) => resizeWall(wall, lengthMm)),
        )
        if (!fitted) return false
        set({ plan: fitted })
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
        set((state) => {
          const plan = {
            ...state.plan,
            walls: state.plan.walls.filter((wall) => wall.id !== wallId),
            // Openings hosted on the wall go with it.
            openings: state.plan.openings.filter(
              (opening) =>
                !(
                  opening.host.kind === 'wall' && opening.host.wallId === wallId
                ),
            ),
          }
          return { plan, ...keptSelection(plan, state.selection) }
        }),

      hoverOpening: (point, toleranceMm) =>
        set((state) => {
          const { tool } = state
          const draftOpening =
            point !== null && (tool === 'door' || tool === 'window')
              ? openingPlacement(state.plan, tool, point, toleranceMm)
              : null
          return draftOpening === null && state.draftOpening === null
            ? state
            : { draftOpening }
        }),

      placeOpening: (point, toleranceMm, findFreeSpot = false) => {
        const { tool, plan } = get()
        if (tool !== 'door' && tool !== 'window') return null
        let placement = openingPlacement(plan, tool, point, toleranceMm)
        const line = placement && openingHostLine(plan, placement.host)
        if (placement && line && !placement.isFree && findFreeSpot) {
          // Look to both sides of the wanted place, nearest first.
          const { host, width, offset: wanted } = placement
          const last = Math.floor(line.length - width)
          for (
            let reach = FREE_SPOT_STEP_MM;
            !placement.isFree && reach <= last + FREE_SPOT_STEP_MM;
            reach += FREE_SPOT_STEP_MM
          ) {
            for (const candidate of [wanted - reach, wanted + reach]) {
              const offset = Math.min(last, Math.max(0, candidate))
              if (isOpeningSpanFree(plan, host, offset, width)) {
                placement = { ...placement, offset, isFree: true }
                break
              }
            }
          }
        }
        if (!placement?.isFree || !line) {
          // From the keyboard there is no preview to show that the wall has no room.
          if (findFreeSpot) set({ notice: 'no-room-for-opening' })
          return null
        }

        const opening = createOpening(
          tool,
          placement.host,
          placement.offset,
          line,
        )
        set((state) => ({
          plan: { ...state.plan, openings: [...state.plan.openings, opening] },
          ...selected({ kind: 'opening', id: opening.id }),
          tool: 'select',
          draftOpening: null,
        }))
        return opening.id
      },

      dragOpening: (openingId, point, grabAlong, toleranceMm) =>
        set((state) => {
          const { plan } = state
          const opening = plan.openings.find((entry) => entry.id === openingId)
          if (!opening) return state
          // Its own wall wins a tie, so the opening does not hop between two rooms sharing a wall.
          const own = locateOnHost(plan, opening.host, point)
          const other = findOpeningHostAt(plan, point, toleranceMm)
          const target =
            own && (!other || own.distance <= other.distance) ? own : other
          if (!target) return state

          const offset = clampOpeningOffset(
            target.line.length,
            opening.width,
            target.along - grabAlong,
          )
          if (
            offset === null ||
            !isOpeningSpanFree(
              plan,
              target.host,
              offset,
              opening.width,
              opening.id,
            )
          )
            return state

          let moved: Opening = { ...opening, host: target.host, offset }
          if (moved.type === 'door' && own && target !== own) {
            // On another wall the door keeps opening into (or out of) the room.
            const wasInward = moved.swing === inwardSwing(own.line)
            const inward = inwardSwing(target.line)
            const outward = inward === 'left' ? 'right' : 'left'
            moved = { ...moved, swing: wasInward ? inward : outward }
          }
          return { plan: updateOpening(plan, openingId, () => moved) }
        }),

      nudgeOpening: (openingId, deltaMm) =>
        set((state) => {
          const { plan } = state
          const opening = plan.openings.find((entry) => entry.id === openingId)
          const line = opening && openingHostLine(plan, opening.host)
          if (!opening || !line) return state
          const offset = clampOpeningOffset(
            line.length,
            opening.width,
            opening.offset + deltaMm,
          )
          if (
            offset === null ||
            !isOpeningSpanFree(
              plan,
              opening.host,
              offset,
              opening.width,
              opening.id,
            )
          )
            return state
          return {
            plan: updateOpening(plan, openingId, (current) => ({
              ...current,
              offset,
            })),
          }
        }),

      setOpeningOffset: (openingId, offsetMm) =>
        get().setOpeningSize(openingId, {}, offsetMm),

      setOpeningSize: (openingId, size, offsetMm) => {
        const { plan } = get()
        const opening = plan.openings.find((entry) => entry.id === openingId)
        const line = opening && openingHostLine(plan, opening.host)
        if (!opening || !line) return false

        const next = { ...opening, ...size }
        const sizes = [next.width, next.height, next.sillHeight]
        if (
          !sizes.every(Number.isInteger) ||
          next.width < MIN_OPENING_WIDTH_MM ||
          next.width > MAX_OPENING_WIDTH_MM ||
          next.height < MIN_OPENING_HEIGHT_MM ||
          next.sillHeight < 0 ||
          next.sillHeight + next.height > plan.ceilingHeight
        )
          return false

        // A typed position must fit as it is; a wider opening may slide back from the end of the wall.
        const offset =
          offsetMm === undefined
            ? clampOpeningOffset(line.length, next.width, next.offset)
            : offsetMm
        if (
          offset === null ||
          !Number.isInteger(offset) ||
          offset < 0 ||
          offset + next.width > line.length ||
          !isOpeningSpanFree(plan, next.host, offset, next.width, next.id)
        )
          return false

        set({
          plan: updateOpening(plan, openingId, () => ({ ...next, offset })),
        })
        return true
      },

      flipDoor: (openingId, what) =>
        set((state) => ({
          plan: updateOpening(state.plan, openingId, (opening) => {
            if (opening.type !== 'door') return opening
            return what === 'hinge'
              ? {
                  ...opening,
                  hinge: opening.hinge === 'start' ? 'end' : 'start',
                }
              : {
                  ...opening,
                  swing: opening.swing === 'left' ? 'right' : 'left',
                }
          }),
        })),

      deleteOpening: (openingId) =>
        set((state) => {
          const plan = {
            ...state.plan,
            openings: state.plan.openings.filter(
              (opening) => opening.id !== openingId,
            ),
          }
          return { plan, ...keptSelection(plan, state.selection) }
        }),

      moveRoom: (roomId, delta) =>
        set((state) => ({
          plan: updateRoom(state.plan, roomId, (room) => ({
            ...room,
            points: translatePoints(room.points, delta),
          })),
        })),

      collidingItemIds: new Set<string>(),

      addItem: (template) => {
        const { canvasSize, viewport } = get()
        const centrePx = centreOf(canvasSize)
        const centre = snapToGrid(
          {
            x: (centrePx.x - viewport.offsetX) / viewport.scale,
            y: (centrePx.y - viewport.offsetY) / viewport.scale,
          },
          pickGridSteps(viewport.scale).minor,
        )
        const item = createItem({ ...template, ...centre })
        set((state) => ({
          plan: withPlacedItem(state.plan, item),
          ...selected({ kind: 'item', id: item.id }),
          tool: 'select',
          draftRect: null,
          draftPolygon: null,
          draftWall: null,
          draftOpening: null,
          calibration: null,
        }))
        return item.id
      },

      duplicateItem: (itemId) => {
        const original = get().plan.items.find((item) => item.id === itemId)
        if (!original) return null
        const box = boundingBox(itemPolygon(original))
        const shift =
          (box ? box.maxX - box.minX : original.width) + ITEM_PLACEMENT_GAP_MM
        const copy = {
          ...original,
          id: createId(),
          x: Math.round(original.x + shift),
        }
        set((state) => ({
          plan: withPlacedItem(state.plan, copy),
          ...selected({ kind: 'item', id: copy.id }),
        }))
        return copy.id
      },

      moveItem: (itemId, delta) =>
        set((state) => ({
          plan: updateItem(state.plan, itemId, (item) => ({
            ...item,
            ...roundPoint({ x: item.x + delta.x, y: item.y + delta.y }),
          })),
        })),

      rotateItem: (itemId, deltaDegrees) =>
        set((state) => ({
          plan: updateItem(state.plan, itemId, (item) => ({
            ...item,
            rotation: normalizeRotation(item.rotation + deltaDegrees),
          })),
        })),

      setItemRotation: (itemId, degrees) => {
        if (!Number.isFinite(degrees)) return false
        const { plan } = get()
        if (!plan.items.some((item) => item.id === itemId)) return false
        set({
          plan: updateItem(plan, itemId, (item) => ({
            ...item,
            rotation: normalizeRotation(degrees),
          })),
        })
        return true
      },

      setItemSize: (itemId, size) => {
        const { plan } = get()
        const item = plan.items.find((candidate) => candidate.id === itemId)
        if (!item) return false
        const next = { ...item, ...size }
        const isValid =
          [next.width, next.depth, next.height].every(
            (value) =>
              Number.isInteger(value) &&
              value >= MIN_ITEM_SIZE_MM &&
              value <= MAX_ITEM_SIZE_MM,
          ) &&
          Number.isInteger(next.elevation) &&
          next.elevation >= 0 &&
          // Nothing reaches above the ceiling.
          next.elevation + next.height <= plan.ceilingHeight
        if (!isValid) return false
        set({ plan: updateItem(plan, itemId, () => next) })
        return true
      },

      renameItem: (itemId, name) =>
        set((state) => ({
          plan: updateItem(state.plan, itemId, (item) => ({
            ...item,
            name: name.trim().slice(0, MAX_ITEM_NAME_LENGTH),
          })),
        })),

      deleteItem: (itemId) =>
        set((state) => {
          const plan = {
            ...state.plan,
            items: state.plan.items.filter((item) => item.id !== itemId),
          }
          return { plan, ...keptSelection(plan, state.selection) }
        }),

      deleteRoom: (roomId) =>
        set((state) => {
          const plan = {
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
          }
          return { plan, ...keptSelection(plan, state.selection) }
        }),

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
        // The walls must stay long enough for their doors and windows.
        const fitted = reconcileOpenings(
          updateRoom(plan, roomId, (current) => ({ ...current, points })),
          plan,
        )
        if (!fitted) return false

        set({ plan: fitted })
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
            const points = room.points.map((candidate) =>
              candidate === point ? { ...candidate, ...target } : candidate,
            )
            // A corner dragged across the opposite wall turns the room inside out:
            // its walls, and the doors in them, would end up facing the wrong way.
            const isFlipped =
              Math.sign(signedArea(points)) !==
              Math.sign(signedArea(room.points))
            return isFlipped ? room : withPoints(room, points)
          })
          if (plan === state.plan) return state
          // A corner cannot be dragged so far that a wall is shorter than its door or window.
          const fitted = reconcileOpenings(plan, state.plan)
          return fitted ? { plan: fitted } : state
        }),

      insertRoomPoint: (roomId, pointId) => {
        const { plan } = get()
        const room = plan.rooms.find((candidate) => candidate.id === roomId)
        const index =
          room?.points.findIndex((point) => point.id === pointId) ?? -1
        if (!room || index === -1) return null

        const start = room.points[index]
        const end = room.points[(index + 1) % room.points.length]
        const middle = roundPoint({
          x: (start.x + end.x) / 2,
          y: (start.y + end.y) / 2,
        })
        const inserted = {
          id: createId(),
          ...middle,
          // Both halves are the same wall.
          ...(start.wallThickness === undefined
            ? {}
            : { wallThickness: start.wallThickness }),
        }
        // The edge is split in two: its openings stay where they are, on whichever half they are in.
        const firstHalf = Math.hypot(middle.x - start.x, middle.y - start.y)
        const openings: Opening[] = []
        for (const opening of plan.openings) {
          if (!isRoomEdgeHost(opening.host, roomId, pointId)) {
            openings.push(opening)
          } else if (opening.offset + opening.width <= firstHalf) {
            openings.push(opening)
          } else if (opening.offset >= firstHalf) {
            openings.push({
              ...opening,
              host: { kind: 'roomEdge', roomId, pointId: inserted.id },
              offset: Math.round(opening.offset - firstHalf),
            })
          } else {
            // A corner cannot go in the middle of a door or window.
            set({ notice: 'opening-in-the-way' })
            return null
          }
        }

        const fitted = reconcileOpenings({
          ...updateRoom(plan, roomId, (current) => ({
            ...current,
            points: [
              ...current.points.slice(0, index + 1),
              inserted,
              ...current.points.slice(index + 1),
            ],
          })),
          openings,
        })
        if (!fitted) return null
        set({ plan: fitted })
        return inserted.id
      },

      removeRoomPoint: (roomId, pointId) =>
        set((state) => {
          const room = state.plan.rooms.find(
            (candidate) => candidate.id === roomId,
          )
          const index =
            room?.points.findIndex((point) => point.id === pointId) ?? -1
          if (!room || index === -1 || room.points.length <= 3) return state

          const count = room.points.length
          const removed = room.points[index]
          const previous = room.points[(index + count - 1) % count]
          const next = room.points[(index + 1) % count]
          const reshaped = withPoints(
            room,
            room.points.filter((point) => point.id !== pointId),
          )
          if (reshaped === room) return state

          // On a straight wall the two edges become one and keep their openings.
          // "Straight" allows the millimetre by which a rounded midpoint misses a diagonal.
          const before = {
            x: removed.x - previous.x,
            y: removed.y - previous.y,
          }
          const span = { x: next.x - previous.x, y: next.y - previous.y }
          const spanLength = Math.hypot(span.x, span.y)
          const isStraight =
            spanLength > 0 &&
            Math.abs(before.x * span.y - before.y * span.x) / spanLength <= 1 &&
            before.x * span.x + before.y * span.y > 0 &&
            Math.hypot(before.x, before.y) < spanLength
          const meetsOpening = state.plan.openings.some(
            (opening) =>
              isRoomEdgeHost(opening.host, roomId, pointId) ||
              isRoomEdgeHost(opening.host, roomId, previous.id),
          )
          // A real corner cannot go while a wall that meets in it has a door or window:
          // the opening would be left without its wall.
          if (!isStraight && meetsOpening)
            return { notice: 'corner-has-opening' as const }

          const shift = Math.hypot(before.x, before.y)
          const openings = state.plan.openings.map((opening): Opening =>
            isRoomEdgeHost(opening.host, roomId, pointId)
              ? {
                  ...opening,
                  host: { kind: 'roomEdge', roomId, pointId: previous.id },
                  offset: Math.round(opening.offset + shift),
                }
              : opening,
          )

          const plan = reconcileOpenings({
            ...updateRoom(state.plan, roomId, () => reshaped),
            openings,
          })
          // Refused when a remaining wall would be too short for its opening.
          if (!plan) return state
          return { plan, ...keptSelection(plan, state.selection) }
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

  // Whatever changed the plan, the list of items that are in the way follows it.
  store.subscribe((state, previous) => {
    if (state.plan === previous.plan) return
    if (!isRestoring && !differOnlyInUnderlay(state.plan, previous.plan)) {
      history.record(previous.plan)
      if (!state.canUndo || state.canRedo)
        store.setState({ canUndo: true, canRedo: false })
    }
    const colliding = collidingItemIds(state.plan)
    if (!sameIds(colliding, state.collidingItemIds))
      store.setState({ collidingItemIds: colliding })
    // A notice explains a refusal; once the plan has changed it is out of date.
    if (state.notice !== null && state.notice === previous.notice)
      store.setState({ notice: null })
  })
  return store
}

export type EditorStore = ReturnType<typeof createEditorStore>

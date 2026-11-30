import type { StoreApi } from 'zustand/vanilla'
import type {
  AlignMode,
  Placement,
  ProductBox,
  AlignmentGuide,
  EdgeBoundary,
  Item,
  Product,
  ItemShape,
  Opening,
  OpeningHost,
  PlanDocument,
  Point,
  RoomKind,
  Side,
  Viewport,
} from '#/domain'
import type { ImageRejection, StoredImage } from '../underlay/imageStore'

/** What a new furniture item starts as (see `items/presets.ts`). */
export interface ItemTemplate {
  kind: string
  name: string
  width: number
  depth: number
  height: number
  color: string
  /** A rectangle when absent. */
  shape?: ItemShape
  /** Height of the bottom above the floor, for things that hang on a wall. On the floor when absent. */
  elevation?: number
  /** Free height under it (a table), and the height of its seat (a chair): see the item schema. */
  clearanceUnder?: number
  seatHeight?: number
}

export type Tool =
  | 'select'
  | 'rect'
  | 'polygon'
  | 'wall'
  | 'column'
  | 'door'
  | 'window'
  | 'calibrate'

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
  /** A side with a door or window in it has to stay a wall. */
  | 'side-has-opening'
  /** The wall of a door or window has no room for a copy of it. */
  | 'no-room-for-copy'
  /** A wall drawn across a room has divided it in two. */
  | 'room-divided'
  /** A wall stops a little short of the room's walls: the room is still one. */
  | 'wall-stops-short'
  /** An item cannot be stood on anything: nothing is under it, or there is no room above. */
  | 'nothing-under'
  /** The change would move, reshape or remove something that is locked. */
  | 'locked'
  /** An item cannot be placed by a wall: there is none on that side of it. */
  | 'no-wall-there'
  /** The size of an item cannot be changed: it follows its product. */
  | 'size-from-product'
  /** A product's size was changed, and the items that follow it took the new size. */
  | 'product-size-applied'
  /** The catalogue has nothing of the item's kind, so it cannot be looked for there. */
  | 'no-catalogue-kind'
  /** A product from the catalogue could not be put on the plan: too many products, or one the plan cannot hold. */
  | 'product-not-placed'

/** Whether a free wall can divide the room it stands in (see `divideStateOf`). */
export type DivideState = 'ready' | 'extend' | 'blocked' | 'not-in-room'

/** What stands in a doorway: a hinged, sliding or pocket door, or nothing. */
export type DoorKind = 'swing' | 'sliding' | 'pocket' | 'passage'

/** What is selected on the plan: one thing at a time. */
export interface Selection {
  kind: 'room' | 'wall' | 'structure' | 'opening' | 'item'
  id: string
}

/** A free wall being drawn, as the two ends of its centre line in plan millimetres. */
export interface DraftWall {
  a: Point
  b: Point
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

/** The plan document and its undo history. */
export interface HistorySlice {
  plan: PlanDocument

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
  /** True between `beginHistoryGroup` and `endHistoryGroup`: views that cost much may wait for the end. */
  isHistoryGroupOpen: boolean
  endHistoryGroup: () => void
  /** Names the step `undo` would take back (it keeps its name through undo and redo); null when there is none. */
  lastHistoryStep: () => number | null
}

/** Pan, zoom and the size of the canvas. */
export interface ViewSlice {
  viewport: Viewport
  /** Size of the canvas element in pixels; null until it has been laid out. */
  canvasSize: CanvasSize | null
  /** Space is held: dragging pans whatever the tool. */
  isPanKeyHeld: boolean

  setPanKeyHeld: (held: boolean) => void
  setCanvasSize: (size: CanvasSize) => void
  /** Moves the view by a distance in screen pixels. */
  panBy: (dx: number, dy: number) => void
  /** Zooms around a screen point (the canvas centre by default). */
  zoomBy: (factor: number, anchor?: Point) => void
  /** Shows the whole plan, clear of the panels; for an empty plan, the origin at the default scale. */
  resetView: () => void
}

/** The active tool, the selection and the notice. */
export interface ToolsSlice {
  tool: Tool
  selection: Selection | null
  notice: Notice | null
  /** The id of the selected room; null when nothing or something else is selected. */
  selectedRoomId: string | null

  setTool: (tool: Tool) => void
  /** Drops whatever is being drawn. */
  clearDraft: () => void
  /** Selects one thing on the plan, or nothing. A selection that does not exist is ignored. */
  select: (selection: Selection | null) => void
  selectRoom: (roomId: string | null) => void
  /** Selects the next (1) or previous (-1) thing on the plan: rooms, walls, openings, then items. */
  selectNext: (direction: 1 | -1) => void
  /** Deletes whatever is selected. */
  deleteSelection: () => void
}

/** Rooms, and the room being drawn. */
export interface RoomsSlice {
  /** How many rooms have been created so far; used to number new ones without repeats. */
  roomsCreated: number
  draftRect: DraftRect | null
  draftPolygon: DraftPolygon | null

  setDraftRect: (draft: DraftRect | null) => void
  addDraftPolygonPoint: (point: Point) => void
  setDraftPolygonCursor: (point: Point) => void
  removeLastDraftPolygonPoint: () => void
  /** Turns the polygon draft into a room. Returns its id, or null when the draft is not a valid room yet. */
  finishDraftPolygon: (name: string) => string | null
  /** Adds a room from two opposite corners. Returns its id, or null when it is too small. */
  addRectRoom: (a: Point, b: Point, name: string) => string | null
  moveRoom: (roomId: string, delta: Point) => void
  renameRoom: (roomId: string, name: string) => void
  /**
   * Says what the space is. A balcony or terrace gets railings on the sides that have no door
   * or window; a room gets its walls back. A loggia keeps what it has.
   */
  setRoomKind: (roomId: string, kind: RoomKind) => void
  /** Sets what stands on the side that starts at `pointId`. False when that side has a door or window and must stay a wall. */
  setEdgeBoundary: (
    roomId: string,
    pointId: string,
    boundary: EdgeBoundary,
  ) => boolean
  /** The side of a room the pointer or the focus is on in the panel: the plan shows which one it is. */
  highlightedEdge: { roomId: string; pointId: string } | null
  highlightEdge: (edge: { roomId: string; pointId: string } | null) => void
  /** The wall of a room the pointer is over with the Select tool: it is marked, and can be dragged. */
  hoveredWall: { roomId: string; pointId: string } | null
  hoverWall: (edge: { roomId: string; pointId: string } | null) => void
  deleteRoom: (roomId: string) => void
  /**
   * Moves a wall of a room across itself, with the facing walls of the rooms on its other side.
   * Refused when a room would stop being one or a door or window would no longer fit.
   */
  moveRoomEdge: (roomId: string, pointId: string, delta: Point) => void
  /** Joins a room with the neighbour beyond one of its walls. */
  mergeRooms: (roomId: string, pointId: string, otherRoomId: string) => boolean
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
}

/** Free walls, and the wall being drawn. */
export interface WallsSlice {
  draftWall: DraftWall | null

  setDraftWall: (draft: DraftWall | null) => void
  /** Adds a free wall between two points. Returns its id, or null when it is too short. */
  /**
   * Adds a free wall. With `newRoomName`, a wall that crosses a room from wall to wall then
   * divides it in two (a second step for undo); the new part gets that name.
   */
  addWall: (
    a: Point,
    b: Point,
    newRoomName?: string,
    /** Drawn with snapping off: the ends are where the user put them, and nothing is assumed. */
    isExact?: boolean,
  ) => string | null
  /**
   * Whether a free wall can divide the room it stands in: `ready` (it runs from wall to wall),
   * `extend` (it would, carried to the room's walls), `blocked` (a door or window is in the
   * way, or a part would be too small), `not-in-room`.
   */
  divideStateOf: (wallId: string) => DivideState
  /**
   * Divides the room a free wall stands in; the wall becomes the wall the two parts share.
   * A wall that stops short is first carried to the room's walls: this is what the user asks for.
   */
  splitRoomAtWall: (wallId: string, newRoomName: string) => boolean
  /**
   * Divides the room only when the wall runs from wall to wall, or its ends were drawn into
   * the room's own wall: what happens by itself after a wall is drawn or reshaped. A wall that
   * stops short stays a partition (a gap may be meant), and `notice` says so when it comes
   * close. With `isExact` (snapping was off) only a wall that reaches exactly divides.
   */
  divideIfAcross: (
    wallId: string,
    newRoomName: string,
    isExact?: boolean,
  ) => boolean
  moveWall: (wallId: string, delta: Point) => void
  moveWallEnd: (wallId: string, end: 'a' | 'b', position: Point) => void
  /** Sets the length of a wall by moving its end `b`. */
  setWallLength: (wallId: string, lengthMm: number) => boolean
  setWallThickness: (wallId: string, thicknessMm: number) => boolean
  deleteWall: (wallId: string) => void
}

/** Doors and windows, and the one being placed. */
export interface OpeningsSlice {
  draftOpening: DraftOpening | null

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
  /**
   * Moves one end of an opening to a place along its wall; the other end stays. The end stops at
   * the ends of the wall, at the next opening and at the smallest and largest width.
   */
  resizeOpening: (
    openingId: string,
    end: 'start' | 'end',
    alongMm: number,
  ) => void
  /** Puts a copy of an opening beside it on the same wall and selects it. Null when the wall has no room. */
  duplicateOpening: (openingId: string) => string | null
  flipDoor: (openingId: string, what: 'hinge' | 'swing') => void
  /** Makes a door hinged, sliding or a pocket door, or a passage without a door; and a passage a door again. */
  setDoorKind: (openingId: string, kind: DoorKind) => void
  /** True for a sliding or pocket door whose leaf has no free wall to go to. */
  isDoorLeafBlocked: (openingId: string) => boolean
  deleteOpening: (openingId: string) => void
}

/** Furniture items. */
export interface ItemsSlice {
  /** Items that overlap a wall or another item, kept up to date with the plan. */
  collidingItemIds: ReadonlySet<string>
  /** Items that stand where a door opens, kept up to date with the plan. */
  doorBlockedItemIds: ReadonlySet<string>
  /** Items that cover most of a window they stand in front of, kept up to date with the plan. */
  windowBlockedItemIds: ReadonlySet<string>
  /**
   * Adds a furniture item and returns its id. Without `at` it goes to the middle of the view,
   * or beside what already stands there; with `at` (plan millimetres) exactly there.
   */
  addItem: (template: ItemTemplate, at?: Point) => string
  /** Adds a copy of an item next to it. Returns the id of the copy. */
  duplicateItem: (itemId: string) => string | null
  moveItem: (itemId: string, delta: Point) => void
  /** Turns an item by an angle in degrees, clockwise on screen. */
  rotateItem: (itemId: string, deltaDegrees: number) => void
  /**
   * Turns an item to an angle. `origin` is the plan as it was when a turning drag began: what
   * stands on the item is then placed from there (see `rotateWithRiders`).
   */
  setItemRotation: (
    itemId: string,
    degrees: number,
    origin?: PlanDocument,
  ) => boolean
  setItemSize: (
    itemId: string,
    size: {
      width?: number
      depth?: number
      height?: number
      elevation?: number
    },
  ) => boolean
  /** Sets position and size together: what dragging a side or corner of an item does. */
  setItemFootprint: (
    itemId: string,
    footprint: { x: number; y: number; width: number; depth: number },
    /** The item as it was when the drag began: the cut of a corner piece is scaled from it. */
    reference?: Item,
  ) => boolean
  /** Sets the width of the arms or the depth of the back of a U-shaped item. False for another shape, or sizes that leave no notch. */
  setItemArms: (
    itemId: string,
    arms: { armWidth?: number; seatDepth?: number },
  ) => boolean
  /**
   * How the item stacks: the free height under it (0 removes it), and whether overlaps with it
   * are reported at all.
   */
  setItemStacking: (
    itemId: string,
    stacking: { clearanceUnder?: number; ignoreOverlap?: boolean },
  ) => boolean
  /** Puts down what no longer has its support under it: called when a resize drag ends. */
  settleItems: () => void
  /** Lifts the item onto the highest thing under its centre. False when nothing is there, or it would not fit under the ceiling. */
  standItemOn: (itemId: string) => boolean
  /** Makes the item a rectangle, an ellipse, a corner piece (an L) or a U, with a cut of a default size. */
  setItemShape: (itemId: string, kind: ItemShape['kind']) => void
  /** Sets the size or the side of the cut of an L-shaped item. False for another shape, or a cut that does not fit. */
  setItemCut: (
    itemId: string,
    cut: { cutWidth?: number; cutDepth?: number; cutSide?: 'left' | 'right' },
  ) => boolean
  /** Sets the colour, given as #rrggbb. */
  setItemColor: (itemId: string, color: string) => boolean
  renameItem: (itemId: string, name: string) => void
  deleteItem: (itemId: string) => void
}

/** The plan image and its calibration. */
export interface UnderlaySlice {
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
  /** Reads the image of an opened plan from the image store; without the file the plan forgets its image. */
  loadUnderlayImage: () => Promise<void>
  /** The browser could not draw the image: say so. The image and its placement are kept. */
  markUnderlayUnreadable: () => void
}

/** Columns: parts of the building that stand in a room. */
export interface StructuresSlice {
  /** Adds a column of the default size, centred on a plan point. Returns its id. */
  addStructure: (at: Point) => string
  moveStructure: (structureId: string, delta: Point) => void
  setStructureSize: (
    structureId: string,
    size: { width?: number; depth?: number },
  ) => boolean
  /** Sets position and size together: what dragging a side or corner of a column does. */
  setStructureFootprint: (
    structureId: string,
    footprint: { x: number; y: number; width: number; depth: number },
  ) => boolean
  /** Adds a copy of a column next to it. Returns the id of the copy. */
  duplicateStructure: (structureId: string) => string | null
  setStructureRotation: (structureId: string, degrees: number) => boolean
  /** Square-cornered or round. */
  setStructureShape: (structureId: string, kind: 'rect' | 'ellipse') => void
  deleteStructure: (structureId: string) => void
}

/** What a product is made from: everything a product has but its id. `undefined` clears a field. */
export type ProductInput = { name: string } & {
  [Key in Exclude<keyof Product, 'id' | 'name'>]?: Product[Key] | undefined
}

/** What the product form is open for: a new product (for an item, or on its own) or an existing one. */
export interface ProductEditorTarget {
  /** The item the new product is for. */
  itemId?: string
  /** The product being changed. */
  productId?: string
}

/** Real products: what the things on the plan are going to be, and what they cost. */
export interface ProductsSlice {
  /** Present while the product form is open. */
  productEditor: ProductEditorTarget | null
  openProductEditor: (target: ProductEditorTarget) => void
  closeProductEditor: () => void
  isShoppingListOpen: boolean
  setShoppingListOpen: (isOpen: boolean) => void
  /** Present while "Find in catalogue" is open for an item; it closes when the item goes away. */
  catalogueFinder: { itemId: string } | null
  /**
   * Opens "Find in catalogue" for an item. False (and the notice `no-catalogue-kind`) for a kind
   * the catalogue does not have, false for an item that is not on the plan.
   */
  openCatalogueFinder: (itemId: string) => boolean
  closeCatalogueFinder: () => void
  /**
   * Adds a product, linked to an item when one is given. Returns its id, or null when it is
   * not something the plan can hold (no name, not a web address, a price without a currency).
   */
  addProduct: (input: ProductInput, itemId?: string) => string | null
  /** Changes fields of a product; a field given as `undefined` is cleared. False when the result would not be a sound product. */
  updateProduct: (productId: string, changes: Partial<ProductInput>) => boolean
  setProductBought: (productId: string, bought: boolean) => void
  /** Removes a product; the items that were it stay on the plan. */
  deleteProduct: (productId: string) => void
  /** Says which product an item is (null: none). False for an item or a product that is not there. */
  setItemProduct: (itemId: string, productId: string | null) => boolean
  /**
   * Switches "size as the product" for an item: on, it takes the sides its product states and
   * keeps to them. False when it cannot be switched (no product, no size, the item is locked).
   */
  setItemSizeFromProduct: (itemId: string, isOn: boolean) => boolean
  /** Swaps the width and depth a product states; the items that follow it turn with it. */
  swapProductSides: (productId: string) => boolean
}

/** A product of the catalogue as it would stand in a stand-in's place, drawn over the plan. */
export interface CatalogueGhost {
  itemId: string
  size: ProductBox
}

/** A short message about what just happened to the plan, with "Undo" (see `ActionToast`). */
export type EditorToast = {
  /** The history step the message is about: "Undo" acts only while it is the last one. */
  historyStep: number
} & (
  | { kind: 'chosen'; name: string }
  | { kind: 'moved'; cm: number; awayFrom: Placement['awayFrom'] }
)

/** Products from the catalogue on the plan: the ghost of one, and choosing it (C4). */
export interface CatalogueSlice {
  /** The product the pointer or the focus is on in "Find in catalogue"; null when none. */
  catalogueGhost: CatalogueGhost | null
  /**
   * Shows a product's ghost, or hides it (null). With `coveredRight` (the pixels of the canvas's
   * right side a panel covers) the view pans when the ghost or its stand-in would be under it.
   */
  showCatalogueGhost: (
    ghost: CatalogueGhost | null,
    options?: { coveredRight?: number },
  ) => void
  /**
   * Chooses a product for an item, as one undo step: adds it, links it, gives the item its size
   * and puts the item where the ghost showed it. Null when refused (a locked item: the notice
   * `locked`; no room for another product); nothing is changed then.
   */
  chooseCatalogueProduct: (
    itemId: string,
    product: ProductInput,
  ) => { placement: Placement; historyStep: number } | null
  /** Takes back a choice, only while it is still the last step. False when it did nothing. */
  undoCatalogueChoice: (historyStep: number) => boolean
  /**
   * Puts a product from the page `/catalog` on the plan, as one undo step: a new item of the
   * furniture `kind` at the product's size (a side it does not state is the kind's usual one),
   * where it can be seen, with the product linked and "size as the product" on. Returns the
   * item's id (it is selected), or null when nothing was changed (an unknown kind, no room for
   * another product).
   */
  placeCatalogueProduct: (product: ProductInput, kind: string) => string | null
  /** The message about the last choice; it goes away on any later change to the plan. */
  toast: EditorToast | null
  dismissToast: () => void
}

/** How an item is to be placed: by the walls around it, or by another item (see `plan/align.ts`). */
export type AlignCommand =
  /** In the middle between the walls on its left and right (`x`), or above and below it (`y`). */
  | { kind: 'centre'; axis: 'x' | 'y' }
  /** Against the wall on one side. */
  | { kind: 'flush'; side: Side }
  /** At an exact distance from the wall on one side, in millimetres. */
  | { kind: 'offset'; side: Side; distance: number }
  /** A side, or the middle, on a line with that of another item. */
  | { kind: 'with'; otherId: string; mode: AlignMode }

/** Placing furniture by what is around it. */
export interface AlignSlice {
  /** The alignments the item being dragged is in: shown as lines across the plan. */
  guides: ReadonlyArray<AlignmentGuide>
  setGuides: (guides: ReadonlyArray<AlignmentGuide>) => void
  /** Moves an item as the command says. False when it cannot be done (no wall on that side, no such item). */
  alignItem: (itemId: string, command: AlignCommand) => boolean
}

/** Locks: what is locked stays where it is and as it is (see `plan/locks.ts`). */
export interface LocksSlice {
  /** Locks or unlocks one thing. */
  setLocked: (target: Selection, locked: boolean) => void
  /** Locks what is selected when it is not locked, unlocks it when it is. False when nothing is selected. */
  toggleSelectionLock: () => boolean
  /** Locks or unlocks the building itself: every room, wall, column, door and window. */
  setStructureLocked: (locked: boolean) => void
}

export type EditorState = HistorySlice &
  ViewSlice &
  ToolsSlice &
  RoomsSlice &
  WallsSlice &
  StructuresSlice &
  OpeningsSlice &
  ItemsSlice &
  ProductsSlice &
  LocksSlice &
  AlignSlice &
  CatalogueSlice &
  UnderlaySlice

/** What every slice gets to read and change the whole editor state. */
export type SetState = StoreApi<EditorState>['setState']
export type GetState = StoreApi<EditorState>['getState']

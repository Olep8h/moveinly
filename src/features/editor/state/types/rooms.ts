import type { EdgeBoundary, Point, RoomBudget, RoomKind } from '#/domain'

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
   * Sets what the owner means to spend on the room's furniture, or clears it (null). Allowed on
   * a locked room, like its name. False for an unknown room or a budget the schema refuses.
   */
  setRoomBudget: (roomId: string, budget: RoomBudget | null) => boolean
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

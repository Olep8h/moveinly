import type { Point } from '#/domain'

/** Whether a free wall can divide the room it stands in (see `divideStateOf`). */
export type DivideState = 'ready' | 'extend' | 'blocked' | 'not-in-room'

/** A free wall being drawn, as the two ends of its centre line in plan millimetres. */
export interface DraftWall {
  a: Point
  b: Point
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

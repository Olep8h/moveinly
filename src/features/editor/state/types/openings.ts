import type { Opening, OpeningHost, Point } from '#/domain'

/** Where the door or window being placed would go, for the wall under the pointer. */
export interface DraftOpening {
  type: Opening['type']
  host: OpeningHost
  offset: number
  width: number
  /** False when another opening is in the way: clicking will not place it. */
  isFree: boolean
}

/** What stands in a doorway: a hinged, sliding or pocket door, or nothing. */
export type DoorKind = 'swing' | 'sliding' | 'pocket' | 'passage'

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

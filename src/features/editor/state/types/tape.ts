import type { Point } from '#/domain'

/** The tape measure while it is out. Nothing of it is part of the plan. */
export interface TapeState {
  /** The ends put by hand; `cursor` is where the second would go now. */
  a: Point | null
  b: Point | null
  cursor: Point | null
  /** Measuring from a piece (M with it selected): to which of its `tapeTargets`. */
  from: { itemId: string; index: number } | null
}

export interface TapeSlice {
  /** Null while the tool is another one. */
  tape: TapeState | null
  /** M: takes the tape (from the selected piece to what is nearest, when one is selected), or puts it away. */
  toggleTape: () => void
  /** A click: the first end, the second, then a new tape. */
  addTapePoint: (point: Point) => void
  setTapeCursor: (point: Point) => void
  /** From a piece: to the next thing around it (1) or the one before (-1). False when there is nothing to step through. */
  nextTapeTarget: (direction: 1 | -1) => boolean
}

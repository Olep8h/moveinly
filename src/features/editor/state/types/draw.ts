import type { Point } from '#/domain'

/** Around what is being drawn: where its next point would go, and an exact length typed for it. */
export interface DrawSlice {
  /** Where a click would put the first point with the tool in hand; null away from the plan. */
  hoverPoint: Point | null
  setHoverPoint: (point: Point | null) => void
  /** The digit that opened the length field beside the pointer; null while it is closed. */
  lengthEntry: string | null
  setLengthEntry: (digit: string | null) => void
}

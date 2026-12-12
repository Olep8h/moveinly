// The developer's brochure sheet of variant A3: a generic printed plan of the same flat (no real
// developer), in plan millimetres so the plan on it lines up with the app's drawing.
import { DRAWING } from './flat'

const { bounds } = DRAWING

/** The sheet: A4 upright around the plan, with room for a header and a legend. */
export const SHEET = (() => {
  const minX = bounds.minX - 1300
  const maxX = bounds.maxX + 1300
  const width = maxX - minX
  const height = Math.round(width * Math.SQRT2)
  const minY = bounds.minY - 3300
  return { minX, minY, maxX, maxY: minY + height }
})()

/** The part of the sheet the crop keeps: the plan and a margin. */
export const SHEET_CROP = {
  minX: bounds.minX - 500,
  minY: bounds.minY - 500,
  maxX: bounds.maxX + 500,
  maxY: bounds.maxY + 500,
}

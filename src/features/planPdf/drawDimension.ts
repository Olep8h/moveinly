// One line of sizes as it is drawn on paper: the line, a slanted tick at every cut, thin lines
// back to the wall, and the sizes to write at it (`placeNumbers` finds each its place).
import { vec } from '#/domain'
import { INK } from './sheet'
import type { Point } from '#/domain'
import type { SizeNumber } from './placeNumbers'
import type { SheetShape } from './sheet'

const LINE_WIDTH = 0.13
const TICK_WIDTH = 0.3
const TICK = 1
/** The thin lines start this far from the wall and pass the line of sizes by as much. */
const REACH = 0.8

/** The angle a text along this direction reads at: from below or from the right, never upside down. */
export function readableAngle(direction: Point): number {
  const angle = (Math.atan2(direction.y, direction.x) * 180) / Math.PI
  // A little past straight up counts as straight up, so a line drawn either way reads the same.
  if (angle >= 89.9) return angle - 180
  if (angle < -90.1) return angle + 180
  return angle + 0
}

export interface PaperDimension {
  /** Ends of the measured line at the wall's face, mm of paper. */
  start: Point
  end: Point
  /** Where it is cut, as shares of its length: the first 0, the last 1. */
  cuts: number[]
  /** What to write on each stretch between two cuts. */
  texts: string[]
  /** Unit vector from the wall to the line of sizes. */
  outward: Point
  /** How far the line is from the wall's face, mm. */
  offset: number
  /** Where the thin lines start, from the wall's face, mm (a second line starts at the first). */
  from?: number
}

export interface DrawnDimension {
  lines: SheetShape[]
  numbers: SizeNumber[]
}

export function drawDimension(line: PaperDimension): DrawnDimension {
  const along = vec.sub(line.end, line.start)
  const length = vec.length(along)
  if (length === 0) return { lines: [], numbers: [] }
  const direction = vec.normalize(along)
  const at = (share: number, out: number): Point =>
    vec.add(
      vec.add(line.start, vec.scale(along, share)),
      vec.scale(line.outward, out),
    )
  const thin = (points: Point[], width = LINE_WIDTH): SheetShape => ({
    kind: 'line',
    points,
    stroke: INK.dimension,
    width,
  })
  const shapes = [thin([at(0, line.offset), at(1, line.offset)])]
  const tick = vec.scale(vec.add(direction, line.outward), TICK / Math.SQRT2)
  for (const cut of line.cuts) {
    const middle = at(cut, line.offset)
    shapes.push(
      thin([at(cut, line.from ?? REACH), at(cut, line.offset + REACH)]),
      thin([vec.sub(middle, tick), vec.add(middle, tick)], TICK_WIDTH),
    )
  }
  return {
    lines: shapes,
    numbers: line.texts.map((text, index) => {
      const middle = (line.cuts[index] + line.cuts[index + 1]) / 2
      return {
        text,
        at: at(middle, line.offset),
        direction,
        outward: line.outward,
        before: middle * length,
        after: (1 - middle) * length,
      }
    }),
  }
}

// Where the sizes are written. Each has its own place, over the middle of its stretch; where that
// is taken (two sides meet in a niche, a stretch is narrower than its number) it goes to the
// nearest free place by its line, with a thin line back to the stretch.
import { polygonContainsPoint, vec } from '#/domain'
import { groundOf, backedText } from './backedText'
import { readableAngle } from './drawDimension'
import { meets } from './meets'
import { FONT, INK } from './sheet'
import type { Point } from '#/domain'
import type { TextShape } from './backedText'
import type { MeasureText, SheetShape } from './sheet'

/** From a line of sizes to the middle of its numbers. */
export const TEXT_GAP = 1.9

/** A size to be written at a line of sizes. */
export interface SizeNumber {
  text: string
  /** The middle of its stretch, on the line. */
  at: Point
  /** Along the line and away from the wall; unit vectors. */
  direction: Point
  outward: Point
  /** How far the line goes on both ways from `at`, mm: back to its start, on to its end. */
  before: number
  after: number
}

export interface Surroundings {
  /** Convex outlines no number may lie over: walls, columns, marks. */
  solid: ReadonlyArray<ReadonlyArray<Point>>
  /** Thin lines a number keeps off when it can. */
  lines: ReadonlyArray<SheetShape>
  /** The room's floor: its furniture is there, so a number from outside does not come in. */
  floor?: ReadonlyArray<Point>
}

/** What a place costs: the cheapest wins, the first of two alike. */
const OVER_NUMBER = 100
const OVER_SOLID = 60
const OVER_LINE = 3
const ON_FLOOR = 8
const OTHER_SIDE = 1
/** Over another stretch of the same line, which has a number of its own. */
const OVER_NEIGHBOUR = 1
/** Away from its own stretch, and for every millimetre of the way. */
const MOVED = 2
const MOVED_MM = 0.3

/** How far along its line a number may go, mm. */
const REACH = 14
const STEP = 0.5

interface Place {
  shape: TextShape
  /** From the stretch to a number that stands elsewhere. */
  leader: Point[] | null
  cost: number
}

function placesOf(number: SizeNumber, measure: MeasureText): Place[] {
  const { at, direction, outward, text } = number
  const half = measure(text, FONT.dimension, 'regular') / 2
  const shifts = [0]
  for (let way = STEP; way <= REACH; way += STEP) shifts.push(way, -way)
  return shifts.flatMap((shift) =>
    [1, -1].map((side): Place => {
      const beside = vec.add(at, vec.scale(outward, side * TEXT_GAP))
      const isMoved = shift !== 0
      // The line back ends at the number's near edge.
      const near = shift - Math.sign(shift) * (half + 0.4)
      const isFar = isMoved && Math.sign(near) === Math.sign(shift)
      return {
        shape: {
          kind: 'text',
          text,
          ...vec.add(beside, vec.scale(direction, shift)),
          size: FONT.dimension,
          weight: 'regular',
          color: INK.dimension,
          align: 'center',
          angle: readableAngle(direction),
        },
        leader: isFar
          ? [at, vec.add(beside, vec.scale(direction, near))]
          : null,
        cost:
          (side === 1 ? 0 : OTHER_SIDE) +
          (isMoved ? MOVED + Math.abs(shift) * MOVED_MM : 0) +
          (isMoved && shift > -number.before && shift < number.after
            ? OVER_NEIGHBOUR
            : 0),
      }
    }),
  )
}

const segmentsOf = (shape: SheetShape): Point[][] =>
  shape.kind === 'line'
    ? shape.points.slice(1).map((point, index) => [shape.points[index], point])
    : []

/** The numbers with their grounds, and the thin lines of those that had to move. */
export function placeNumbers(
  numbers: ReadonlyArray<SizeNumber>,
  around: Surroundings,
  measure: MeasureText,
): SheetShape[] {
  const lines = around.lines.flatMap(segmentsOf)
  const written: Array<{ place: Place; ground: Point[] }> = []

  const priceOf = (place: Place) => {
    const ground = groundOf(place.shape, measure)
    const count = (outlines: ReadonlyArray<ReadonlyArray<Point>>) =>
      outlines.filter((outline) => meets(ground, outline)).length
    const { leader } = place
    return (
      place.cost +
      OVER_NUMBER *
        (count(written.map((one) => one.ground)) +
          written.filter(
            (one) =>
              (leader && meets(leader, one.ground)) ||
              (one.place.leader && meets(one.place.leader, ground)),
          ).length) +
      OVER_SOLID * count(around.solid) +
      OVER_LINE * count(lines) +
      (around.floor && polygonContainsPoint(around.floor, place.shape)
        ? ON_FLOOR
        : 0)
    )
  }
  const write = (place: Place) =>
    written.push({ place, ground: groundOf(place.shape, measure) })

  // First every number whose own place is free, then the others round them.
  const placed = new Map<SizeNumber, Place>()
  const waiting = numbers.filter((number) => {
    const [own] = placesOf(number, measure)
    if (priceOf(own) > 0) return true
    write(own)
    placed.set(number, own)
    return false
  })
  for (const number of waiting) {
    const priced = placesOf(number, measure).map((place) => ({
      place,
      price: priceOf(place),
    }))
    const { place } = priced.reduce((best, one) =>
      one.price < best.price - 1e-9 ? one : best,
    )
    write(place)
    placed.set(number, place)
  }

  const places = numbers.flatMap((number) => placed.get(number) ?? [])
  return [
    ...places.flatMap(({ leader }): SheetShape[] =>
      leader
        ? [{ kind: 'line', points: leader, stroke: INK.dimension, width: 0.13 }]
        : [],
    ),
    ...places.flatMap(({ shape }) => backedText(shape, measure)),
  ]
}

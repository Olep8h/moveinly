// A side of a room (or a partition) with its sizes: what is between its doors and windows, and
// under that its whole length.
import { polygonContainsPoint, vec } from '#/domain'
import { drawDimension } from './drawDimension'
import { cm } from './roomTexts'
import type { DimensionLine, Point, Room } from '#/domain'
import type { Projection } from './projection'
import type { MeasureText, SheetShape } from './sheet'

/** From the wall to its first line of sizes, and from that to the whole length, mm of paper. */
const FIRST_LINE = 5
const NEXT_LINE = 5.5
/** What both lines and the numbers over the outer one need beside a wall. */
export const AROUND_ROOM = FIRST_LINE + NEXT_LINE + 3.5

/** A line of sizes beside its wall: the stretches, and the whole length when there are several. */
export function drawSide(
  side: DimensionLine,
  isOutside: boolean,
  { scale, toPaper }: Projection,
  measure: MeasureText,
): SheetShape[] {
  const outward = isOutside ? side.outward : vec.scale(side.outward, -1)
  // Inside there is no wall to keep clear of.
  const wall = isOutside ? side.thickness / scale : 0
  const ends = {
    start: toPaper(side.start),
    end: toPaper(side.end),
    outward,
    from: wall + 0.8,
  }
  const whole = { ...ends, cuts: [0, 1], texts: [cm(side.length)] }
  const first = wall + FIRST_LINE
  if (side.stops.length === 2)
    return drawDimension({ ...whole, offset: first }, measure)
  return [
    ...drawDimension(
      {
        ...ends,
        cuts: side.stops.map((stop) => stop / side.length),
        texts: side.stops
          .slice(1)
          .map((stop, index) => cm(stop - side.stops[index])),
        offset: first,
      },
      measure,
    ),
    ...drawDimension(
      { ...whole, from: first, offset: first + NEXT_LINE },
      measure,
    ),
  ]
}

/** True when the lines of a side can stand out of the room: not over another part of the room. */
export function hasRoomOutside(
  room: Room,
  outline: Point[],
  side: DimensionLine,
  scale: number,
) {
  const middle = vec.scale(vec.add(side.start, side.end), 0.5)
  const reach = side.thickness + (FIRST_LINE + NEXT_LINE) * scale
  return [0.4, 0.7, 1].every((share) => {
    const point = vec.add(
      middle,
      vec.scale(
        side.outward,
        side.thickness + 50 + (reach - side.thickness) * share,
      ),
    )
    return !polygonContainsPoint(
      outline.length >= 3 ? outline : room.points,
      point,
    )
  })
}

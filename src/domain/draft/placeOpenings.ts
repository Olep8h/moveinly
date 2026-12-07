// The draft's doors, windows and passages put into the plan's walls: each goes into the wall
// nearest the middle of its segment, as wide as the segment runs along that wall. One that finds
// no wall, or would cut into another, is left out and counted.
import {
  DEFAULT_DOOR,
  DEFAULT_WINDOW,
  createOpening,
  findOpeningHostAt,
  isOpeningSpanFree,
} from '../plan/openings'
import { dot, sub } from '../geometry/vec'
import type { Opening, PlanDocument } from '../plan/schema'
import type { Point } from '../geometry/vec'

/** A segment shorter than this along its wall (mm) was drawn across it: the default width then. */
const MIN_DRAWN_WIDTH = 300

export interface DrawnOpening {
  type: Opening['type']
  from: Point
  to: Point
}

export function placeOpenings(
  plan: PlanDocument,
  drawn: readonly DrawnOpening[],
  tolerance: number,
): { openings: Opening[]; leftOut: number } {
  const openings: Opening[] = []
  let leftOut = 0
  for (const opening of drawn) {
    const sofar = { ...plan, openings }
    const middle = {
      x: (opening.from.x + opening.to.x) / 2,
      y: (opening.from.y + opening.to.y) / 2,
    }
    const hit = findOpeningHostAt(sofar, middle, tolerance)
    if (!hit) {
      leftOut++
      continue
    }
    const along = Math.abs(
      dot(sub(opening.to, opening.from), hit.line.direction),
    )
    const usual =
      opening.type === 'window' ? DEFAULT_WINDOW.width : DEFAULT_DOOR.width
    const wanted = along >= MIN_DRAWN_WIDTH ? along : usual
    const width = Math.floor(Math.min(wanted, hit.line.length) / 10) * 10
    if (width <= 0) {
      leftOut++
      continue
    }
    const offset = Math.round(
      Math.min(hit.line.length - width, Math.max(0, hit.along - width / 2)),
    )
    if (!isOpeningSpanFree(sofar, hit.host, offset, width)) {
      leftOut++
      continue
    }
    openings.push({
      ...createOpening(opening.type, hit.host, offset, hit.line),
      width,
    })
  }
  return { openings, leftOut }
}

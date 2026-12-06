// Daylight from windows as a brighter part of the floor (the walk, slice 2: Q6 B of
// docs/superpowers/specs/2026-12-05-walkthrough-design.md). No light is simulated: the viewer draws
// each patch over the floor, brightest at the window.
import { clipConvex } from '../geometry/polygon'
import { add, scale } from '../geometry/vec'
import { isFloorLength, openingHostLine, pointOnHost } from '../plan/openings'
import { roomAtPoint } from './walkStart'
import type { Point } from '../geometry/vec'
import type { PlanDocument } from '../plan/schema'

export interface DaylightPatch {
  /** The floor the light falls on, plan millimetres. */
  footprint: Point[]
  /** The window's inner edge, where the light is brightest. */
  from: { a: Point; b: Point }
  /** How strong it is, 0 to 1. */
  strength: number
}

/** The light reaches this share of the window's top into the room... */
const DEPTH_SHARE = 0.6
/** ...but no less and no farther than these, millimetres. */
const MIN_DEPTH = 600
const MAX_DEPTH = 1800
/** How far past the wall band a point is looked at to tell which room is on that side, mm. */
const PROBE = 100
/** It widens by this share of the window's width on each side. */
const SPREAD = 0.15

/**
 * The floor each window of an indoor room lights: its width at the wall, reaching into the room by
 * 0.6 of the window's top (600 to 1800 mm) and widening a little, cut to the room. A window to the
 * floor gives a stronger patch. A window between two indoor rooms, between two outdoor ones, or in a
 * free wall gives none.
 */
export function daylightPatches(plan: PlanDocument): DaylightPatch[] {
  return plan.openings.flatMap((opening): DaylightPatch[] => {
    if (opening.type !== 'window' || opening.host.kind !== 'roomEdge') return []
    const line = openingHostLine(plan, opening.host)
    if (!line) return []
    const middle = pointOnHost(line, opening.offset + opening.width / 2, 0)
    // The room on each side of the wall: the light falls into the one indoor side whose other side
    // is not indoor, whichever face the window was put on (review, 2026-12-06).
    const sides = ([1, -1] as const).map((sign) => {
      const depth = Math.max(0, sign * line.bandFrom, sign * line.bandTo)
      const room = roomAtPoint(
        plan,
        add(middle, scale(line.normal, sign * (depth + PROBE))),
      )
      return { sign, depth, room, isIndoor: room?.kind === 'room' }
    })
    const lit = sides.filter((side) => side.isIndoor)
    if (lit.length !== 1) return []
    const { sign, depth, room } = lit[0]
    if (!room) return []
    const inward = scale(line.normal, sign)
    const reach = Math.min(
      MAX_DEPTH,
      Math.max(MIN_DEPTH, DEPTH_SHARE * (opening.sillHeight + opening.height)),
    )
    const a = pointOnHost(line, opening.offset, sign * depth)
    const b = pointOnHost(line, opening.offset + opening.width, sign * depth)
    const spread = scale(line.direction, SPREAD * opening.width)
    const quad = [
      a,
      b,
      add(add(b, scale(inward, reach)), spread),
      add(add(a, scale(inward, reach)), scale(spread, -1)),
    ]
    const footprint = clipConvex(room.points, quad)
    if (footprint.length < 3) return []
    return [
      {
        footprint,
        from: { a, b },
        strength: isFloorLength(opening) ? 1 : 0.7,
      },
    ]
  })
}

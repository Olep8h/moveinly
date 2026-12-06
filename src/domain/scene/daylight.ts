// Daylight from windows as a brighter part of the floor (the walk, slice 2: Q6 B of
// docs/superpowers/specs/2026-12-05-walkthrough-design.md). No light is simulated: the viewer draws
// each patch over the floor, brightest at the window.
import { clipConvex, polygonContainsPoint } from '../geometry/polygon'
import { add, scale } from '../geometry/vec'
import { isFloorLength, openingHostLine, pointOnHost } from '../plan/openings'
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
/** It widens by this share of the window's width on each side. */
const SPREAD = 0.15

/**
 * The floor each window of an indoor room lights: its width at the wall, reaching into the room by
 * 0.6 of the window's top (600 to 1800 mm) and widening a little, cut to the room. A window to the
 * floor gives a stronger patch. Windows of balconies and in free walls give none.
 */
export function daylightPatches(plan: PlanDocument): DaylightPatch[] {
  return plan.openings.flatMap((opening): DaylightPatch[] => {
    if (opening.type !== 'window' || opening.host.kind !== 'roomEdge') return []
    const { roomId } = opening.host
    const room = plan.rooms.find((candidate) => candidate.id === roomId)
    if (!room || room.kind !== 'room') return []
    const line = openingHostLine(plan, opening.host)
    if (!line) return []
    const middle = pointOnHost(line, opening.offset + opening.width / 2, 0)
    const inward = polygonContainsPoint(
      room.points,
      add(middle, scale(line.normal, 10)),
    )
      ? line.normal
      : scale(line.normal, -1)
    const depth = Math.min(
      MAX_DEPTH,
      Math.max(MIN_DEPTH, DEPTH_SHARE * (opening.sillHeight + opening.height)),
    )
    const a = pointOnHost(line, opening.offset, 0)
    const b = pointOnHost(line, opening.offset + opening.width, 0)
    const spread = scale(line.direction, SPREAD * opening.width)
    const quad = [
      a,
      b,
      add(add(b, scale(inward, depth)), spread),
      add(add(a, scale(inward, depth)), scale(spread, -1)),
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

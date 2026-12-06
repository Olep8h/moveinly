// A ceiling light per room for the walk (slice 2: Q6 B of
// docs/superpowers/specs/2026-12-05-walkthrough-design.md). The viewer turns each into a light.
import {
  polygonArea,
  polygonCentroid,
  polygonContainsPoint,
} from '../geometry/polygon'
import { innerPoint } from './roomPoint'
import type { Point } from '../geometry/vec'
import type { PlanDocument } from '../plan/schema'

/** How far under its room's ceiling a light hangs, millimetres: as low as a pendant, so the ceiling is not burnt white. */
export const CEILING_LIGHT_DROP = 900

/** Under a low ceiling (an attic) the light stays above the eye (1600 mm): no lower than this, mm... */
const LOWEST_LIGHT = 1800
/** ...and never in the ceiling. */
const CEILING_GAP = 100

const lightHeight = (ceiling: number) =>
  Math.min(
    ceiling - CEILING_GAP,
    Math.max(ceiling - CEILING_LIGHT_DROP, LOWEST_LIGHT),
  )

export interface RoomLight {
  roomId: string
  /** Where it hangs on the plan, and how high (millimetres above the floor). */
  position: Point
  height: number
  /** The room's area, square millimetres: a bigger room gets a stronger light. */
  area: number
}

/** One light per indoor room, at its middle (or, for an L, the point farthest from its walls), a little under its ceiling. */
export function roomLights(plan: PlanDocument): RoomLight[] {
  return plan.rooms.flatMap((room): RoomLight[] => {
    if (room.kind !== 'room') return []
    // The middle of the room's area; for a shape whose middle is outside it (an L), its inner point.
    const middle = polygonCentroid(room.points)
    const position = polygonContainsPoint(room.points, middle)
      ? middle
      : innerPoint(room)
    if (!position) return []
    return [
      {
        roomId: room.id,
        position,
        height: lightHeight(room.ceilingHeight ?? plan.ceilingHeight),
        area: Math.abs(polygonArea(room.points)),
      },
    ]
  })
}

/**
 * The `count` lights nearest `at`, nearest first: the viewer lights only these (a fixed number of
 * lights keeps every frame's cost bounded however many rooms a flat has, review 2026-12-06).
 */
export function nearestLights(
  lights: ReadonlyArray<RoomLight>,
  at: Point,
  count: number,
): RoomLight[] {
  const away = (light: RoomLight) =>
    Math.hypot(light.position.x - at.x, light.position.y - at.y)
  return [...lights].sort((a, b) => away(a) - away(b)).slice(0, count)
}

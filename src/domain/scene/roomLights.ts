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
        height: (room.ceilingHeight ?? plan.ceilingHeight) - CEILING_LIGHT_DROP,
        area: Math.abs(polygonArea(room.points)),
      },
    ]
  })
}

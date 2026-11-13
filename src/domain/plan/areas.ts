import { polygonArea } from '../geometry/polygon'
import type { PlanDocument, RoomKind } from './schema'

/** True for the kinds of rooms that are not living area: they are totalled separately. */
export function isOutdoorKind(kind: RoomKind): boolean {
  return kind !== 'room'
}

/**
 * Floor area of the plan in square millimetres: rooms on one side,
 * balconies, loggias and terraces on the other.
 */
export function planAreas(plan: Pick<PlanDocument, 'rooms'>): {
  indoor: number
  outdoor: number
} {
  let indoor = 0
  let outdoor = 0
  for (const room of plan.rooms) {
    const area = polygonArea(room.points)
    if (isOutdoorKind(room.kind)) outdoor += area
    else indoor += area
  }
  return { indoor, outdoor }
}

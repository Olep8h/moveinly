import { polygonContainsPoint, signedArea } from '../geometry/polygon'
import { roomWalls } from '../geometry/walls'
import { add, normalize, scale, sub } from '../geometry/vec'
import type { PlanDocument } from './schema'

/** How far outside a side it is checked (millimetres): closer than any wall is thin. */
const PROBE_DISTANCE = 10

/** Where along a side it is checked: a side counts when most of these places are against a wall. */
const SAMPLES = [0.2, 0.5, 0.8]

/**
 * The sides of a room that lie against the wall of another room: for a balcony, the side at the
 * house. Returned as the ids of the points those sides start at.
 * A side counts when just outside it, along most of its length, there is another room's wall.
 */
export function edgesAgainstOtherRooms(
  plan: PlanDocument,
  roomId: string,
): Set<string> {
  const room = plan.rooms.find((entry) => entry.id === roomId)
  const against = new Set<string>()
  if (!room) return against

  const walls = plan.rooms
    .filter((other) => other.id !== roomId)
    .flatMap((other) => roomWalls(other, plan.wallThickness))
    .filter((wall) => wall.thickness > 0)
    .map((wall) => wall.polygon)
  if (walls.length === 0) return against

  // With Y growing down, a positive shoelace area means the outside is to the left of travel.
  const outwardSign = signedArea(room.points) > 0 ? 1 : -1
  room.points.forEach((start, index) => {
    const end = room.points[(index + 1) % room.points.length]
    const direction = normalize(sub(end, start))
    const outward = scale(
      { x: direction.y, y: -direction.x },
      // Just outside the side: inside the neighbour's wall when the side lies against it,
      // however thin that wall is.
      outwardSign * PROBE_DISTANCE,
    )
    const hits = SAMPLES.filter((share) => {
      const probe = add(add(start, scale(sub(end, start), share)), outward)
      return walls.some((wall) => polygonContainsPoint(wall, probe))
    })
    if (hits.length * 2 > SAMPLES.length) against.add(start.id)
  })
  return against
}

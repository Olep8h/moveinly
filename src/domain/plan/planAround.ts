// The part of a plan that can matter to a product in a stand-in's place: what lies within `reach`
// of the stand-in, and what lies in line with its sides (where its free space is measured). The
// catalogue judges many products against one place; against the neighbourhood each judgement
// looks at fewer things and gives the same answer as against the whole plan.
import { convexPolygonsOverlap, footprintParts } from '../geometry/items'
import { wallPolygon } from '../geometry/freeWall'
import { polygonContainsPoint } from '../geometry/polygon'
import { roomWalls } from '../geometry/walls'
import { WINDOW_FRONT_DEPTH } from './clearance'
import { doorSwingArea, openingHostLine, pointOnHost } from './openings'
import { MAX_REACH } from './freeSpace'
import { itemFrame } from './freeSpaceLimits'
import { stackOf } from './stacking'
import type { Point } from '../geometry/vec'
import type { Item, Opening, PlanDocument } from './schema'

/** Kept on top of every distance, so a thing on the very edge is never lost to rounding. */
const SAFETY = 10

/**
 * The plan with only the walls, columns, doors, windows and items that can matter to a product
 * standing in the item's place, `reach` being the furthest such a product can stand out from the
 * stand-in (its largest side, plus `SNUG_MARGIN` for the snug check):
 * - everything within `reach` of the stand-in, in its own frame (where a product can stand);
 * - everything in line with its sides, out to `MAX_REACH` (how far `freeSpaceAround` looks);
 * - the stand-in, what it stands on, what stands on it, and the rooms it is in;
 * - the room or wall each kept door or window is in (its place on the plan is measured on it).
 * `fitForPlace`, `fitsInPlace`, `fitAmount`, `freeSpaceAround`, `placementFor` and `ghostOf` give
 * the same answers on it as on the whole plan for products whose sides are within `reach`.
 * The whole plan for an unknown item.
 */
export function planAround(
  plan: PlanDocument,
  itemId: string,
  reach: number,
): PlanDocument {
  const item = plan.items.find((candidate) => candidate.id === itemId)
  if (!item) return plan
  const regions = regionsOf(item, Math.max(0, reach))
  const isNear = (pieces: Point[][]) =>
    pieces.some(
      (piece) =>
        piece.length >= 3 &&
        regions.some((region) => convexPolygonsOverlap(piece, region)),
    )

  const own = stackOf(plan, itemId)
  const supports = supportsOf(plan, item)
  const items = plan.items.filter(
    (other) =>
      own.has(other.id) ||
      supports.has(other.id) ||
      isNear(footprintParts(other)),
  )
  const openings = plan.openings.filter((opening) =>
    isNear(openingPieces(plan, opening)),
  )
  const hostRooms = new Set<string>()
  const hostWalls = new Set<string>()
  for (const { host } of openings)
    if (host.kind === 'roomEdge') hostRooms.add(host.roomId)
    else hostWalls.add(host.wallId)

  const rooms = plan.rooms.filter(
    (room) =>
      hostRooms.has(room.id) ||
      polygonContainsPoint(room.points, item) ||
      isNear(roomWalls(room, plan.wallThickness).map((wall) => wall.polygon)),
  )
  const walls = plan.walls.filter(
    (wall) => hostWalls.has(wall.id) || isNear([wallPolygon(wall)]),
  )
  const structures = plan.structures.filter((structure) =>
    isNear(footprintParts(structure)),
  )
  return { ...plan, rooms, walls, structures, openings, items }
}

/**
 * Where something has to be to matter, as polygons on the plan: the stand-in grown by `reach`
 * on every side, and the bands its sides sweep across and along, out to `MAX_REACH`.
 */
function regionsOf(item: Item, reach: number): Point[][] {
  const frame = itemFrame(item)
  const box = (x: number, y: number) =>
    [
      { x: -x, y: -y },
      { x, y: -y },
      { x, y },
      { x: -x, y },
    ].map(frame.toPlan)
  const halfWidth = item.width / 2
  const halfDepth = item.depth / 2
  const far = MAX_REACH + SAFETY
  return [
    box(halfWidth + reach + SAFETY, halfDepth + reach + SAFETY),
    box(halfWidth + far, halfDepth + SAFETY),
    box(halfWidth + SAFETY, halfDepth + far),
  ]
}

/** The items under the stand-in, down to the floor: it stands on them. */
function supportsOf(plan: PlanDocument, item: Item): Set<string> {
  const ids = new Set<string>()
  for (
    let support = item.standsOn;
    support !== undefined && !ids.has(support);
    support = plan.items.find((other) => other.id === support)?.standsOn
  )
    ids.add(support)
  return ids
}

/**
 * Where a door or window can be in a product's way: a door's swing (none for a sliding door), the
 * floor in front of a window on both sides of its wall (which holds what `windowZones` takes).
 * A passage is in no one's way.
 */
function openingPieces(plan: PlanDocument, opening: Opening): Point[][] {
  if (opening.type === 'passage') return []
  const line = openingHostLine(plan, opening.host)
  if (!line) return []
  if (opening.type === 'door') return [doorSwingArea(line, opening)]
  const from =
    Math.min(line.bandFrom, line.bandTo) - WINDOW_FRONT_DEPTH - SAFETY
  const to = Math.max(line.bandFrom, line.bandTo) + WINDOW_FRONT_DEPTH + SAFETY
  const near = opening.offset - SAFETY
  const far = opening.offset + opening.width + SAFETY
  return [
    [
      pointOnHost(line, near, from),
      pointOnHost(line, far, from),
      pointOnHost(line, far, to),
      pointOnHost(line, near, to),
    ],
  ]
}

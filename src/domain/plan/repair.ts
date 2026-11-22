// What the schema cannot say: whether the geometry of a plan makes sense.
// The editor never produces a plan that fails these checks, but a file from elsewhere can.
import { distance } from '../geometry/vec'
import { isSimplePolygon } from '../geometry/polygon'
import { clampOpeningOffset, openingHostLine, sameHost } from './openings'
import { settleProductSizes } from './productSizes'
import { settleStacking } from './stacking'
import type { Item, Opening, PlanDocument } from './schema'

/**
 * True when an opening already kept on the same host is in the way. Openings of two rooms that meet
 * in a shared wall are not compared: the editor lets rooms be pushed together, and nothing
 * the editor allows may be taken out by a repair.
 */
function overlapsOnItsHost(
  plan: PlanDocument,
  opening: Opening,
  offset: number,
): boolean {
  return plan.openings.some(
    (kept) =>
      sameHost(kept.host, opening.host) &&
      kept.offset < offset + opening.width &&
      offset < kept.offset + kept.width,
  )
}

/** A rectangular item cannot have a cut; a cut that does not fit makes the item a plain rectangle. */
function withSoundShape(item: Item): Item {
  const { shape } = item
  if (shape.kind !== 'l') return item
  return shape.cutWidth < item.width && shape.cutDepth < item.depth
    ? item
    : { ...item, shape: { kind: 'rect' } }
}

/**
 * Makes a plan the editor can work with: removes rooms that are not simple polygons, free walls
 * without length and openings that cannot be where they are (no wall, wider than the wall,
 * on top of another opening), and pulls back openings that stick out of their wall.
 * Returns the same plan when nothing was wrong. `removed` counts what was taken out.
 */
export function repairPlan(plan: PlanDocument): {
  plan: PlanDocument
  removed: number
} {
  const rooms = plan.rooms.filter((room) => isSimplePolygon(room.points))
  const walls = plan.walls.filter((wall) => distance(wall.a, wall.b) > 0)
  // Heights follow what stands on what: a lamp left on the floor under its table is put on it.
  // And sizes follow products, for the items that are linked so.
  const items = settleStacking(
    settleProductSizes({ ...plan, items: plan.items.map(withSoundShape) }),
    { placed: 'all' },
  ).items
  const structure: PlanDocument = { ...plan, rooms, walls, items, openings: [] }

  // One at a time, so that each opening is checked against the ones already kept.
  let sound = structure
  for (const opening of plan.openings) {
    const line = openingHostLine(structure, opening.host)
    const isOnWall =
      opening.host.kind === 'wall' ||
      (structure.rooms
        .find(
          (room) =>
            opening.host.kind === 'roomEdge' && room.id === opening.host.roomId,
        )
        ?.points.find(
          (point) =>
            opening.host.kind === 'roomEdge' &&
            point.id === opening.host.pointId,
        )?.boundary ?? 'wall') === 'wall'
    const offset =
      line && isOnWall
        ? clampOpeningOffset(line.length, opening.width, opening.offset)
        : null
    if (offset === null || overlapsOnItsHost(sound, opening, offset)) continue
    const kept: Opening =
      offset === opening.offset ? opening : { ...opening, offset }
    sound = { ...sound, openings: [...sound.openings, kept] }
  }

  const removed =
    plan.rooms.length -
    rooms.length +
    (plan.walls.length - walls.length) +
    (plan.openings.length - sound.openings.length)
  const isUnchanged =
    removed === 0 &&
    items.every((item, index) => item === plan.items[index]) &&
    sound.openings.every((opening, index) => opening === plan.openings[index])
  return { plan: isUnchanged ? plan : sound, removed }
}

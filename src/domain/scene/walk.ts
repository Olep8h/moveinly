// Walking through the plan (the walk in 3D, slice 1: docs/superpowers/specs/2026-12-05-walkthrough-design.md).
// A person is a circle on the plan; walking is a 2D question at a fixed height, in plan millimetres.
import { footprintParts } from '../geometry/items'
import { polygonContainsPoint, polygonEdges } from '../geometry/polygon'
import {
  closestPointOnSegment,
  distanceToSegment,
  segmentIntersection,
} from '../geometry/segment'
import { add, distance, scale, sub } from '../geometry/vec'
import { planScene } from './planScene'
import type { Point } from '../geometry/vec'
import type { PlanDocument } from '../plan/schema'
import type { Prism } from './planScene'

/** Where the eye is, above the floor. */
export const EYE_HEIGHT = 1600
/** The person, seen from above. */
export const WALKER_RADIUS = 250
/** Things no higher than this (a rug) are walked over. */
const LOW_OBSTACLE = 300
/** Things hung this high or higher are walked under. */
const BODY_TOP = 1800
/** The straight walk's step. */
const STEP = 20
/**
 * An obstacle closer than this at the start of a move is one the walker is already in (a start in a
 * chair): it is left out. Well under the radius, so a walker a few millimetres too close to a wall
 * (looking around moves the eye a little) is still stopped by it.
 */
const INSIDE = WALKER_RADIUS - 100

export type WalkObstacleLabel =
  | { kind: 'wall' }
  | { kind: 'railing' }
  | { kind: 'column' }
  | { kind: 'item'; name: string }

export interface WalkObstacle {
  /** Convex pieces in plan coordinates. */
  parts: Point[][]
  label: WalkObstacleLabel
}

export interface WalkWorld {
  obstacles: WalkObstacle[]
}

/** Why a walk ended short of where it was going. */
export type WalkStop =
  | {
      kind: 'narrow'
      /** The passage between the two, in millimetres (to 10 mm). */
      width: number
      between: [WalkObstacleLabel, WalkObstacleLabel]
    }
  | { kind: 'blocked'; by: WalkObstacleLabel }

const isAtBodyHeight = (from: number, to: number) =>
  from < BODY_TOP && to > LOW_OBSTACLE

/**
 * What stops a person: walls (cut around doors and passages; a window, its pane included, is wall), railings, columns,
 * and furniture whose top is above 300 mm and whose bottom is below 1800 mm.
 */
export function walkWorld(plan: PlanDocument): WalkWorld {
  const scene = planScene(plan)
  const building = (prisms: Prism[], label: WalkObstacleLabel) =>
    prisms
      .filter((prism) => isAtBodyHeight(prism.from, prism.to))
      .map((prism) => ({ parts: [prism.footprint], label }))
  return {
    obstacles: [
      ...building(scene.walls, { kind: 'wall' }),
      // A window is wall, also one down to the floor (its pane, where no wall piece is left).
      ...building(scene.glass, { kind: 'wall' }),
      ...building(scene.railings, { kind: 'railing' }),
      ...building(scene.columns, { kind: 'column' }),
      ...plan.items
        .filter((item) =>
          isAtBodyHeight(item.elevation, item.elevation + item.height),
        )
        .map((item) => ({
          parts: footprintParts(item),
          label: { kind: 'item', name: item.name } as const,
        })),
    ],
  }
}

function partDistance(part: Point[], point: Point): number {
  if (polygonContainsPoint(part, point)) return 0
  return Math.min(
    ...polygonEdges(part).map((edge) => distanceToSegment(point, edge)),
  )
}

function obstacleDistance(obstacle: WalkObstacle, point: Point): number {
  return Math.min(...obstacle.parts.map((part) => partDistance(part, point)))
}

const freeOf = (obstacles: WalkObstacle[], point: Point) =>
  obstacles.every(
    (obstacle) => obstacleDistance(obstacle, point) >= WALKER_RADIUS - 1e-6,
  )

/** Whether a person can stand here. */
export function isFreeAt(world: WalkWorld, point: Point): boolean {
  return freeOf(world.obstacles, point)
}

/** The obstacles a walker at `point` is not already standing in. */
const aroundOf = (world: WalkWorld, point: Point) =>
  world.obstacles.filter(
    (obstacle) => obstacleDistance(obstacle, point) >= INSIDE,
  )

/** Moves `point` out of a convex part it is closer to than the radius, the shortest way. */
function pushOut(part: Point[], point: Point): Point {
  const edges = polygonEdges(part)
  const nearest = edges
    .map((edge) => closestPointOnSegment(point, edge))
    .reduce((best, candidate) =>
      distance(point, candidate) < distance(point, best) ? candidate : best,
    )
  const gap = distance(point, nearest)
  if (polygonContainsPoint(part, point)) {
    // Inside: out through the nearest side, then a radius beyond it.
    const out = sub(nearest, point)
    const size = Math.hypot(out.x, out.y)
    if (size === 0) return point
    return add(nearest, scale(out, WALKER_RADIUS / size))
  }
  if (gap >= WALKER_RADIUS) return point
  return add(nearest, scale(sub(point, nearest), WALKER_RADIUS / gap))
}

/**
 * One small move (keep `delta` at 50 mm or less) that slides along what it meets: the walker is
 * pushed back out of anything it would overlap, so the part of the move along a wall stays.
 */
export function moveWalker(world: WalkWorld, from: Point, delta: Point): Point {
  const around = aroundOf(world, from)
  let point = add(from, delta)
  for (let pass = 0; pass < 3; pass++) {
    for (const obstacle of around)
      for (const part of obstacle.parts) point = pushOut(part, point)
  }
  return freeOf(around, point) ? point : from
}

function obstaclesDistance(a: WalkObstacle, b: WalkObstacle): number {
  let best = Infinity
  for (const one of a.parts)
    for (const other of b.parts) {
      for (const point of one) best = Math.min(best, partDistance(other, point))
      for (const point of other) best = Math.min(best, partDistance(one, point))
    }
  return best
}

/** The two closest points of two obstacles (a vertex of one and the nearest point of the other). */
function closestPair(a: WalkObstacle, b: WalkObstacle): [Point, Point] {
  let best: [Point, Point] = [a.parts[0][0], b.parts[0][0]]
  let bestDistance = Infinity
  const consider = (vertex: Point, parts: Point[][], vertexFirst: boolean) => {
    for (const part of parts)
      for (const edge of polygonEdges(part)) {
        const near = closestPointOnSegment(vertex, edge)
        const gap = distance(vertex, near)
        if (gap < bestDistance) {
          bestDistance = gap
          best = vertexFirst ? [vertex, near] : [near, vertex]
        }
      }
  }
  for (const part of a.parts) for (const v of part) consider(v, b.parts, true)
  for (const part of b.parts) for (const v of part) consider(v, a.parts, false)
  return best
}

/** Narrower than this, a gap between walls is not an opening one is told about, millimetres. */
const MIN_OPENING = 300

const isBuilding = (obstacle: WalkObstacle) => obstacle.label.kind !== 'item'

function stopAt(
  around: WalkObstacle[],
  end: Point,
  next: Point,
  from: Point,
  to: Point,
): WalkStop {
  const hit = around.reduce((best, obstacle) =>
    obstacleDistance(obstacle, next) < obstacleDistance(best, next)
      ? obstacle
      : best,
  )
  const line = { a: from, b: to }
  const other = around
    .filter(
      (obstacle) =>
        obstacle !== hit &&
        obstacleDistance(obstacle, end) < 2 * WALKER_RADIUS &&
        obstaclesDistance(obstacle, hit) < 2 * WALKER_RADIUS,
    )
    .filter((obstacle) => {
      const [p, q] = closestPair(hit, obstacle)
      return segmentIntersection({ a: p, b: q }, line) !== null
    })
    .sort((x, y) => obstaclesDistance(x, hit) - obstaclesDistance(y, hit))
    .at(0)
  if (!other) return { kind: 'blocked', by: hit.label }
  const width = obstaclesDistance(hit, other)
  // A gap in the building narrower than any door (by a window in a corner, say) is no way through.
  if (isBuilding(hit) && isBuilding(other) && width < MIN_OPENING)
    return { kind: 'blocked', by: hit.label }
  return {
    kind: 'narrow',
    width: Math.round(width / 10) * 10,
    between: [hit.label, other.label],
  }
}

/**
 * Walks straight from `from` towards `to` in 20 mm steps, without sliding, and says where it ended
 * and why it stopped short: a passage too narrow (between which two, and how wide) or what is in the way.
 * What the walker already stands in at `from` does not stop it.
 */
export function walkTowards(
  world: WalkWorld,
  from: Point,
  to: Point,
): { end: Point; stop: WalkStop | null } {
  const around = aroundOf(world, from)
  const length = distance(from, to)
  const steps = Math.ceil(length / STEP)
  let end = from
  for (let i = 1; i <= steps; i++) {
    const next =
      i === steps ? to : add(from, scale(sub(to, from), (i * STEP) / length))
    if (!freeOf(around, next))
      return { end, stop: stopAt(around, end, next, from, to) }
    end = next
  }
  return { end: { ...to }, stop: null }
}

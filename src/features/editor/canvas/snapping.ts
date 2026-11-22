// Snapping for drawing and editing: first to the corners of other rooms, then to the grid.
import {
  itemPolygon,
  roomOuterOutline,
  roundPoint,
  snapToGrid,
  vec,
  wallPolygon,
} from '#/domain'
import { pickGridSteps } from './grid'
import type { PlanDocument, Point, Viewport } from '#/domain'

/** How close (in screen pixels) a point must be to a target coordinate to snap to it. */
export const SNAP_TOLERANCE_PX = 8

/** Coordinates worth aligning to, per axis, in plan millimetres. Sorted, without duplicates. */
export interface SnapTargets {
  xs: number[]
  ys: number[]
}

export interface SnapOptions {
  /** Grid step in millimetres, used where no target is close enough. */
  gridStep: number
  /** Snap distance to a target, in millimetres. */
  tolerance: number
  targets: SnapTargets
  /** With snapping off the result is only rounded to integer millimetres. */
  disabled?: boolean
}

function sortedUnique(values: ReadonlyArray<number>): number[] {
  return [...new Set(values)].sort((a, b) => a - b)
}

/** What is being edited, and so must not be snapped to itself. */
export interface SnapExclusions {
  excludeRoomId?: string
  excludeWallId?: string
  excludeItemId?: string
  /** Several items to leave out: the dragged one and what stands on it. */
  excludeItemIds?: ReadonlySet<string>
  excludeStructureId?: string
}

/**
 * Inner corners and outer wall corners of the rooms, the ends and corners of free walls,
 * and the corners of furniture.
 * Aligning a corner with a neighbour's outer wall corner puts the two rooms one wall apart,
 * which is how adjacent rooms are meant to sit.
 */
export function snapTargets(
  plan: PlanDocument,
  exclude: SnapExclusions = {},
): SnapTargets {
  const corners = [
    ...plan.rooms
      .filter((room) => room.id !== exclude.excludeRoomId)
      .flatMap((room) => [
        ...room.points,
        ...roomOuterOutline(room, plan.wallThickness),
        // Beside a railing or an open side there is no wall of this room to stand against:
        // a neighbour still goes one wall thickness away, so that its own wall has room.
        ...(room.points.some((point) => (point.boundary ?? 'wall') !== 'wall')
          ? roomOuterOutline(
              {
                points: room.points.map(({ id, x, y }) => ({ id, x, y })),
              },
              plan.wallThickness,
            )
          : []),
      ]),
    // Free walls: their ends (a new wall can start where another one ends) and the corners
    // of their outline (furniture can stand flush against either face).
    ...plan.walls
      .filter((wall) => wall.id !== exclude.excludeWallId)
      .flatMap((wall) => [wall.a, wall.b, ...wallPolygon(wall)]),
    // Furniture lines up with other furniture, and stands flush against columns.
    ...plan.items
      .filter(
        (item) =>
          item.id !== exclude.excludeItemId &&
          !exclude.excludeItemIds?.has(item.id),
      )
      .flatMap(itemPolygon),
    ...plan.structures
      .filter((structure) => structure.id !== exclude.excludeStructureId)
      .flatMap(itemPolygon),
  ].map(roundPoint)
  return {
    xs: sortedUnique(corners.map((corner) => corner.x)),
    ys: sortedUnique(corners.map((corner) => corner.y)),
  }
}

/** The smallest move that puts one of `values` onto one of `targets`, if within tolerance. */
function offsetToNearestTarget(
  values: ReadonlyArray<number>,
  targets: ReadonlyArray<number>,
  tolerance: number,
): number | null {
  let best: number | null = null
  for (const value of values) {
    for (const target of targets) {
      const offset = target - value
      if (
        Math.abs(offset) <= tolerance &&
        (best === null || Math.abs(offset) < Math.abs(best))
      ) {
        best = offset
      }
    }
  }
  return best
}

/**
 * How far to move a point, or a group of points moving together, so that it snaps.
 * Each axis is decided on its own: a target coordinate within tolerance wins;
 * otherwise the first point goes to the grid.
 */
export function snapOffset(
  points: ReadonlyArray<Point>,
  options: SnapOptions,
): Point {
  if (points.length === 0) return { x: 0, y: 0 }
  const [first] = points
  if (options.disabled) return vec.sub(roundPoint(first), first)

  const toGrid = vec.sub(snapToGrid(first, options.gridStep), first)
  const { targets, tolerance } = options
  return {
    x:
      offsetToNearestTarget(
        points.map((point) => point.x),
        targets.xs,
        tolerance,
      ) ?? toGrid.x,
    y:
      offsetToNearestTarget(
        points.map((point) => point.y),
        targets.ys,
        tolerance,
      ) ?? toGrid.y,
  }
}

/**
 * Snap offset for points being drawn or moved in the editor: other rooms' corners first,
 * then the grid that is visible at the current zoom.
 * `excludeRoomId` is the room being edited; `ownPoints` are its corners that stay put
 * (aligning with them keeps walls straight while one corner is dragged).
 */
export function snapInPlan(
  plan: PlanDocument,
  viewport: Viewport,
  points: ReadonlyArray<Point>,
  options: SnapExclusions & {
    disabled?: boolean
    ownPoints?: ReadonlyArray<Point>
  } = {},
): Point {
  const targets = snapTargets(plan, options)
  const own = options.ownPoints ?? []
  return snapOffset(points, {
    gridStep: pickGridSteps(viewport.scale).minor,
    tolerance: SNAP_TOLERANCE_PX / viewport.scale,
    targets: {
      xs: [...targets.xs, ...own.map((point) => point.x)],
      ys: [...targets.ys, ...own.map((point) => point.y)],
    },
    disabled: options.disabled,
  })
}

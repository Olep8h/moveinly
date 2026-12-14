// The plan's solids as three.js geometry, and where the camera stands to look at them.
import { Shape, Vector2, Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import type { PlanScene, Point, Prism } from '#/domain'

/** The model is built in metres: one plan millimetre is this many scene units. */
export const MM = 0.001

/**
 * The outline of something on the plan as a shape to build geometry from.
 * The plan's Y runs down the screen; negating it here and laying the result flat (see `layFlat`)
 * puts the plan's Y on the scene's depth axis without mirroring the model.
 */
export function toShape(footprint: ReadonlyArray<Point>): Shape {
  return new Shape(
    footprint.map((point) => new Vector2(point.x * MM, -point.y * MM)),
  )
}

/** Turns geometry built upright in the XY plane so that it lies on the floor and rises along Y. */
export function layFlat<T extends BufferGeometry>(
  geometry: T,
  lift: number,
): T {
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(0, lift, 0)
  return geometry
}

/** What is left of a solid below a height; null when it starts above it. */
export function cutAt(prism: Prism, height: number): Prism | null {
  if (prism.from >= height) return null
  return prism.to <= height ? prism : { ...prism, to: height }
}

/** Where the camera looks and where it starts, for a model of this size. All in scene units (metres). */
export function framing(
  bounds: NonNullable<PlanScene['bounds']>,
  /**
   * The view's width over its height, and its vertical field of view. A narrow view (a phone held
   * upright) stands the camera further back, so that the model's width fits (finding 11 of the
   * mobile audit); a wide one keeps the view it always had.
   */
  view: { aspect: number; fovDegrees: number } = {
    aspect: 16 / 9,
    fovDegrees: 45,
  },
) {
  const width = (bounds.maxX - bounds.minX) * MM
  const depth = (bounds.maxY - bounds.minY) * MM
  const size = Math.max(width, depth, 2)
  const target = new Vector3(
    ((bounds.minX + bounds.maxX) / 2) * MM,
    0,
    ((bounds.minY + bounds.maxY) / 2) * MM,
  )
  // From the front (the bottom of the plan) and well above the walls, so that the rooms
  // are looked into: a doll's house view.
  const offset = new Vector3(0, size * 1.25 + 2, size * 0.7)
  const halfWide = Math.tan((view.fovDegrees * Math.PI) / 360) * view.aspect
  // The front of the model is nearer than its middle, so it looks wider: half its depth is added.
  const fitsWidth = (width * 0.55) / halfWide + depth / 2
  const stepBack = Math.max(1, fitsWidth / offset.length())
  return {
    size,
    target,
    position: target.clone().add(offset.multiplyScalar(stepBack)),
  }
}

export type Framing = ReturnType<typeof framing>

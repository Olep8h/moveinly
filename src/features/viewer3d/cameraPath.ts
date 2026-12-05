// A2 (`docs/DESIGN.md`, "Motion"): the 3D view opens from the plan as it was on the canvas, looked at
// straight down, and the camera swings into the doll's-house view; back to the plan, the other way.
import { Spherical, Vector3 } from 'three'
import { pxToMm } from '#/domain'
import { MM } from './geometry'
import type { Viewport } from '#/domain'

/** Where the camera stands and what it looks at, in scene units (metres). */
export interface CameraView {
  target: Vector3
  position: Vector3
}

/** How far off the vertical a view from above stands: the screen's top stays the plan's top. */
const OFF_VERTICAL = 0.001

/**
 * The view from above that shows what the canvas shows: it looks down at the middle of the canvas,
 * from as high as fits the canvas's height of plan into the camera's vertical field of view.
 */
export function topView(
  viewport: Viewport,
  canvas: { width: number; height: number },
  fovDegrees: number,
): CameraView {
  const middle = pxToMm({ x: canvas.width / 2, y: canvas.height / 2 }, viewport)
  const halfHeight = (canvas.height / viewport.scale / 2) * MM
  const height = halfHeight / Math.tan(((fovDegrees / 2) * Math.PI) / 180)
  const target = new Vector3(middle.x * MM, 0, middle.y * MM)
  return {
    target,
    position: target.clone().add(new Vector3(0, height, OFF_VERTICAL)),
  }
}

function sphericalOf(view: CameraView): Spherical {
  return new Spherical().setFromVector3(view.position.clone().sub(view.target))
}

/**
 * The camera `share` of the way (0 to 1) from one view to another: what it looks at moves on a
 * straight line, and the camera swings around it (distance, height angle and turn change evenly),
 * so it never cuts through the model or dips under the floor.
 */
export function cameraAt(
  from: CameraView,
  to: CameraView,
  share: number,
): CameraView {
  const a = sphericalOf(from)
  const b = sphericalOf(to)
  // The shorter way round.
  let turn = b.theta - a.theta
  if (turn > Math.PI) turn -= 2 * Math.PI
  if (turn < -Math.PI) turn += 2 * Math.PI
  const way = new Spherical(
    a.radius + (b.radius - a.radius) * share,
    a.phi + (b.phi - a.phi) * share,
    a.theta + turn * share,
  )
  const target = from.target.clone().lerp(to.target, share)
  return {
    target,
    position: target.clone().add(new Vector3().setFromSpherical(way)),
  }
}

/** A CSS `cubic-bezier()` easing as a function of time share (0 to 1). */
export function cubicBezier(
  points: readonly [number, number, number, number] | readonly number[],
): (share: number) => number {
  const [x1 = 0, y1 = 0, x2 = 1, y2 = 1] = points
  const at = (p1: number, p2: number, t: number) =>
    3 * (1 - t) * (1 - t) * t * p1 + 3 * (1 - t) * t * t * p2 + t * t * t
  const slope = (p1: number, p2: number, t: number) =>
    3 * (1 - t) * (1 - t) * p1 +
    6 * (1 - t) * t * (p2 - p1) +
    3 * t * t * (1 - p2)
  return (share) => {
    if (share <= 0) return 0
    if (share >= 1) return 1
    // Newton's method for the curve's t at this x, then bisection if it stalls.
    let t = share
    for (let step = 0; step < 8; step++) {
      const error = at(x1, x2, t) - share
      const d = slope(x1, x2, t)
      if (Math.abs(error) < 1e-7) return at(y1, y2, t)
      if (Math.abs(d) < 1e-6) break
      t -= error / d
    }
    let low = 0
    let high = 1
    t = share
    for (let step = 0; step < 40; step++) {
      const x = at(x1, x2, t)
      if (Math.abs(x - share) < 1e-7) break
      if (x < share) low = t
      else high = t
      t = (low + high) / 2
    }
    return at(y1, y2, t)
  }
}

/** The view with the camera moved along its line of sight to within `min`..`max` of what it looks at. */
export function withinReach(
  view: CameraView,
  min: number,
  max: number,
): CameraView {
  const offset = view.position.clone().sub(view.target)
  const distance = Math.min(max, Math.max(min, offset.length()))
  return {
    target: view.target.clone(),
    position: view.target.clone().add(offset.setLength(distance)),
  }
}

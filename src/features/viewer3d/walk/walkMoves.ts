// Moving the walk's camera: the eye and what it looks at (just ahead) always move together.
import { Vector3 } from 'three'
import { moveWalker } from '#/domain'
import { MM } from '../geometry'
import {
  LOOK_AHEAD,
  MAX_LOOK,
  poseOf,
  turnHeading,
  turnOf,
  walkDelta,
} from './walkCamera'
import type { CameraView } from '../cameraPath'
import type { WalkKey } from './walkCamera'
import type { Point, WalkWorld } from '#/domain'

/** The longest single move given to `moveWalker`, millimetres. */
const PIECE = 50

/** How far the head is tilted from level, radians (positive is up). */
export function pitchOf(view: CameraView): number {
  const look = view.target.clone().sub(view.position)
  return Math.asin(Math.max(-1, Math.min(1, look.y / look.length())))
}

/** The view looking along `heading` (plan) with the head tilted by `pitch`. */
function looking(position: Vector3, heading: Point, pitch: number): CameraView {
  const flat = Math.cos(pitch)
  return {
    position,
    target: position
      .clone()
      .add(
        new Vector3(
          heading.x * flat,
          Math.sin(pitch),
          heading.y * flat,
        ).setLength(LOOK_AHEAD),
      ),
  }
}

/** The view moved on the plan by `delta` millimetres, looking the same way. */
export function shiftView(view: CameraView, delta: Point): CameraView {
  const by = new Vector3(delta.x * MM, 0, delta.y * MM)
  return {
    position: view.position.clone().add(by),
    target: view.target.clone().add(by),
  }
}

/** The head tilted by `radians` (up is positive), at most 60° from level. */
export function tiltView(view: CameraView, radians: number): CameraView {
  const pitch = Math.max(-MAX_LOOK, Math.min(MAX_LOOK, pitchOf(view) + radians))
  return looking(view.position.clone(), poseOf(view).heading, pitch)
}

/** Walks `distance` millimetres on the plan from `from` in `pieces`, sliding along what it meets. */
function walked(world: WalkWorld, from: Point, delta: Point): Point {
  const size = Math.hypot(delta.x, delta.y)
  const pieces = Math.max(1, Math.ceil(size / PIECE))
  let at = from
  for (let i = 0; i < pieces; i++)
    at = moveWalker(world, at, { x: delta.x / pieces, y: delta.y / pieces })
  return at
}

/** The view after the held keys acted for `seconds`: turned, then walked, the tilt kept. */
export function stepView(
  view: CameraView,
  world: WalkWorld,
  keys: ReadonlySet<WalkKey>,
  seconds: number,
): CameraView {
  const pose = poseOf(view)
  const heading = turnHeading(pose.heading, turnOf(keys, seconds))
  const to = walked(world, pose.position, walkDelta(keys, heading, seconds))
  const position = new Vector3(to.x * MM, view.position.y, to.y * MM)
  return looking(position, heading, pitchOf(view))
}

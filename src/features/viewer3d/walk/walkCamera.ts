// The walk's camera and moves (slice 1 of docs/superpowers/specs/2026-12-05-walkthrough-design.md).
// Plan millimetres (X right, Y down) map to the scene as x -> x, y -> z, in metres.
import { Vector3 } from 'three'
import { EYE_HEIGHT } from '#/domain'
import { MM } from '../geometry'
import type { CameraView } from '../cameraPath'
import type { Point, WalkPose } from '#/domain'

/** Metres between the eye and what the controls look at: turning the controls turns the head. */
export const LOOK_AHEAD = 0.01
/** Walking speed, millimetres a second. */
export const WALK_SPEED = 1200
/** Turning speed with the keys, radians a second. */
export const TURN_SPEED = Math.PI / 2
/**
 * One key press moves at least this far (millimetres) or turns at least this much (owner,
 * 2026-12-05: about 25 cm or 10°); under reduced motion it is exactly one such step.
 */
export const KEY_STEP = 250
export const KEY_TURN = Math.PI / 18
/** One press of Page Up or Page Down tilts the head this much. */
export const LOOK_STEP = Math.PI / 12
/** The head tilts at most this much up or down from level. */
export const MAX_LOOK = Math.PI / 3

const MIN_GLIDE_MS = 300
const MAX_GLIDE_MS = 1200

export type WalkKey =
  | 'forward'
  | 'back'
  | 'left'
  | 'right'
  | 'turnLeft'
  | 'turnRight'
  | 'lookUp'
  | 'lookDown'

/** The camera at the eye of a person standing at `pose`, looking level along the heading. */
export function eyeView(pose: WalkPose): CameraView {
  const position = new Vector3(
    pose.position.x * MM,
    EYE_HEIGHT * MM,
    pose.position.y * MM,
  )
  return {
    position,
    target: position
      .clone()
      .add(
        new Vector3(pose.heading.x, 0, pose.heading.y).setLength(LOOK_AHEAD),
      ),
  }
}

/** Where a camera at the eye stands on the plan, and the way it looks (level). */
export function poseOf(view: CameraView): WalkPose {
  const look = view.target.clone().sub(view.position)
  const size = Math.hypot(look.x, look.z) || 1
  return {
    position: { x: view.position.x / MM, y: view.position.z / MM },
    heading: { x: look.x / size, y: look.z / size },
  }
}

/** How long a glide from one place to another lasts: at twice walking speed, 300 ms to 1.2 s. */
export function glideMs(from: Point, to: Point): number {
  const ms =
    (Math.hypot(to.x - from.x, to.y - from.y) / (2 * WALK_SPEED)) * 1000
  return Math.round(Math.min(MAX_GLIDE_MS, Math.max(MIN_GLIDE_MS, ms)))
}

const KEYS: Record<string, WalkKey> = {
  w: 'forward',
  arrowup: 'forward',
  s: 'back',
  arrowdown: 'back',
  a: 'left',
  d: 'right',
  arrowleft: 'turnLeft',
  arrowright: 'turnRight',
  pageup: 'lookUp',
  pagedown: 'lookDown',
}

/** The walking key a keyboard key is, or null. */
export function walkKeyOf(key: string): WalkKey | null {
  return KEYS[key.toLowerCase()] ?? null
}

/** The heading turned by `radians`; positive turns right (clockwise on the plan). */
export function turnHeading(heading: Point, radians: number): Point {
  const cos = Math.cos(radians)
  const sin = Math.sin(radians)
  return {
    x: heading.x * cos - heading.y * sin,
    y: heading.x * sin + heading.y * cos,
  }
}

/** How far the held keys move a person in `seconds`, on the plan, at walking speed in any direction. */
export function walkDelta(
  keys: ReadonlySet<WalkKey>,
  heading: Point,
  seconds: number,
): Point {
  const ahead = Number(keys.has('forward')) - Number(keys.has('back'))
  const aside = Number(keys.has('right')) - Number(keys.has('left'))
  const right = { x: -heading.y, y: heading.x }
  const x = heading.x * ahead + right.x * aside
  const y = heading.y * ahead + right.y * aside
  const size = Math.hypot(x, y)
  if (size === 0) return { x: 0, y: 0 }
  const distance = WALK_SPEED * seconds
  return { x: (x / size) * distance, y: (y / size) * distance }
}

/** How far the held keys turn a person in `seconds`; positive is right. */
export function turnOf(keys: ReadonlySet<WalkKey>, seconds: number): number {
  return (
    (Number(keys.has('turnRight')) - Number(keys.has('turnLeft'))) *
    TURN_SPEED *
    seconds
  )
}

/** How long a press of `key` walks or turns at least, seconds: a quick tap still makes a step. */
export function minPressSeconds(key: WalkKey): number {
  if (key === 'turnLeft' || key === 'turnRight') return KEY_TURN / TURN_SPEED
  if (key === 'lookUp' || key === 'lookDown') return 0
  return KEY_STEP / WALK_SPEED
}

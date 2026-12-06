// The camera's vertical field of view: wider while walking, so that a room is seen and not only the
// wall ahead (owner, 2026-12-05). The model view keeps its own.
import type { WalkMode } from './walkLimits'

/** Degrees, vertical, looking at the model from outside. */
export const MODEL_FOV = 45
/** Degrees, vertical, at the eye of a person walking. */
export const WALK_FOV = 70
/** It changes over the time of the glide in or out (1.2 s). */
const FOV_SPEED = (WALK_FOV - MODEL_FOV) / 1.2

export function fovTarget(mode: WalkMode): number {
  return mode === 'entering' || mode === 'walking' ? WALK_FOV : MODEL_FOV
}

/** The field of view `seconds` later on its way from `current` to `target`. */
export function fovStep(
  current: number,
  target: number,
  seconds: number,
): number {
  const most = FOV_SPEED * seconds
  if (Math.abs(target - current) <= most) return target
  return current + Math.sign(target - current) * most
}

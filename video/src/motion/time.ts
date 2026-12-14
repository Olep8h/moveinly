// The app's motion (`src/lib/motion.ts`) as frame math: every value comes from the frame number,
// so a render is the same every time. No CSS animation, transition or timer is used.
import { Easing } from 'remotion'
import { MOTION, SPRING, springProgress } from '#/lib/motion'
import type { Spring } from '#/lib/motion'

export const FPS = 30

/** Milliseconds since the start of a scene at `frame`, `speed` times faster than real time. */
export function msAt(frame: number, speed = 1): number {
  return (frame * 1000 * speed) / FPS
}

/** How fast a scene plays its timings: as written, or faster when it is given less time than that. */
export function speedFor(
  nominalFrames: number,
  durationInFrames: number,
): number {
  return Math.max(1, nominalFrames / durationInFrames)
}

/** 0 before `start`, 1 after `start + duration` (milliseconds), eased in between. */
export function progress(
  ms: number,
  start: number,
  duration: number,
  easing: (share: number) => number = (share) => share,
): number {
  if (duration <= 0) return ms >= start ? 1 : 0
  const share = Math.min(1, Math.max(0, (ms - start) / duration))
  return easing(share)
}

/** A spring from 0 to 1 that starts at `start` (milliseconds); it may pass 1 a little on its way. */
export function springFrom(ms: number, start: number, spring: Spring): number {
  return springProgress(spring, (ms - start) / 1000)
}

/** The app's easings (`MOTION.enter`, `MOTION.move`) and springs. */
export const EASE = {
  enter: Easing.bezier(
    ...(MOTION.enter as unknown as [number, number, number, number]),
  ),
  move: Easing.bezier(
    ...(MOTION.move as unknown as [number, number, number, number]),
  ),
}

export { SPRING }

/** The app's durations in milliseconds. */
export const DURATION = {
  fast: MOTION.fast * 1000,
  base: MOTION.base * 1000,
  slow: MOTION.slow * 1000,
  reveal: MOTION.reveal * 1000,
  camera: MOTION.camera * 1000,
} as const

/** A value between two numbers. */
export function mix(from: number, to: number, share: number): number {
  return from + (to - from) * share
}

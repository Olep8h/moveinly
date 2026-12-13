import { MOTION, SPRING, springProgress } from './motion'

/** How long a number takes to roll to its new value (A4). */
export const ROLL_MS = MOTION.reveal * 1000

/** A frame that took longer counts as this long. */
export const LONGEST_FRAME_MS = 50

/**
 * How far the roll is after one more frame. A slow frame (the dialog that brought the number is
 * closing) does not use the roll up: a slow machine rolls in larger steps and a little longer, as the
 * walk does, instead of jumping to the end.
 */
export function rolledMs(elapsedMs: number, frameMs: number): number {
  return elapsedMs + Math.min(frameMs, LONGEST_FRAME_MS)
}

/**
 * Numbers (minor units) on their way from `from` to `to`, `elapsedMs` after they started: along the
 * `settle` spring, whole, never past the new value (a sum never shows more than it is), and exactly
 * the new values once `ROLL_MS` has passed.
 */
export function rollAt(
  from: ReadonlyArray<number>,
  to: ReadonlyArray<number>,
  elapsedMs: number,
): { values: number[]; done: boolean } {
  if (elapsedMs >= ROLL_MS) return { values: [...to], done: true }
  const progress = Math.min(1, springProgress(SPRING.settle, elapsedMs / 1000))
  return {
    values: to.map((target, index) => {
      const start = from[index] ?? target
      return Math.round(start + (target - start) * progress)
    }),
    done: false,
  }
}

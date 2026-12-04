import { MOTION, SPRING, springProgress } from './motion'

/** How long a number takes to roll to its new value (A4). */
export const ROLL_MS = MOTION.reveal * 1000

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

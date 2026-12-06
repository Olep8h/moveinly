// Key presses while walking: a held key acts every frame; a key let go before it made its step (25 cm
// or 10°: owner, 2026-12-05) acts on only until it has, whatever the frame rate.
import { minPressSeconds } from './walkCamera'
import type { WalkKey } from './walkCamera'

export interface FramePieces {
  /** What to act out this frame, in order: the held keys together, then each early one alone. */
  pieces: Array<{ keys: Set<WalkKey>; seconds: number }>
  /** Seconds each key has acted, this frame included. */
  done: Map<WalkKey, number>
  /** Keys let go early whose step is now made. */
  finished: WalkKey[]
}

export function framePieces(
  held: ReadonlySet<WalkKey>,
  done: ReadonlyMap<WalkKey, number>,
  early: ReadonlySet<WalkKey>,
  seconds: number,
): FramePieces {
  const next = new Map(done)
  const pieces: FramePieces['pieces'] = []
  const finished: WalkKey[] = []
  const still = new Set([...held].filter((key) => !early.has(key)))
  if (still.size > 0) {
    pieces.push({ keys: still, seconds })
    for (const key of still) next.set(key, (next.get(key) ?? 0) + seconds)
  }
  for (const key of early) {
    if (!held.has(key)) continue
    const acted = next.get(key) ?? 0
    const part = Math.max(0, Math.min(seconds, minPressSeconds(key) - acted))
    if (part > 0) pieces.push({ keys: new Set([key]), seconds: part })
    next.set(key, acted + part)
    if (acted + part >= minPressSeconds(key) - 1e-9) finished.push(key)
  }
  return { pieces, done: next, finished }
}

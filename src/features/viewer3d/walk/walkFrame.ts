// One drawn frame of walking (owner, 2026-12-06): the walker goes by the time the frame took, so a
// slow machine walks in jerks but never slower.
import { stepView } from './walkMoves'
import { framePieces } from './walkPresses'
import type { CameraView } from '../cameraPath'
import type { WalkKey } from './walkCamera'
import type { WalkWorld } from '#/domain'

/** A frame longer than this (a tab back from the background, a stall) counts as this, seconds. */
export const MAX_FRAME = 0.5
/** A frame is walked in pieces no longer than this, seconds: the same path as at 10 frames a second. */
const FRAME_PIECE = 0.1

export interface WalkFrame {
  view: CameraView
  /** Seconds each key has acted, this frame included. */
  done: Map<WalkKey, number>
  /** Keys let go early whose step is now made, each once. */
  finished: WalkKey[]
}

export function walkFrame(args: {
  view: CameraView
  world: WalkWorld
  held: ReadonlySet<WalkKey>
  done: ReadonlyMap<WalkKey, number>
  early: ReadonlySet<WalkKey>
  /** Seconds since each key went down: frames are drawn on demand, so the first one after a press
   * may come after a long idle time, and the key acts only for its own part of it. None: held long. */
  ages: ReadonlyMap<WalkKey, number>
  delta: number
}): WalkFrame {
  const { world, early, ages } = args
  const held = new Set(args.held)
  let view = args.view
  let done = new Map(args.done)
  const finished: WalkKey[] = []
  const length = Math.min(Math.max(args.delta, 0), MAX_FRAME)
  // The frame in time order, as seconds before its end: cut every 0.1 s and where a key went down.
  const cuts = new Set<number>([length])
  for (let at = length - FRAME_PIECE; at > 1e-9; at -= FRAME_PIECE) cuts.add(at)
  for (const age of ages.values()) if (age > 1e-9 && age < length) cuts.add(age)
  const marks = [...cuts, 0].sort((a, b) => b - a)
  for (let i = 0; i + 1 < marks.length && held.size > 0; i++) {
    const from = marks[i]
    const seconds = from - marks[i + 1]
    if (seconds <= 1e-9) continue
    const down = new Set(
      [...held].filter((key) => (ages.get(key) ?? Infinity) >= from - 1e-9),
    )
    if (down.size === 0) continue
    const frame = framePieces(down, done, early, seconds)
    for (const piece of frame.pieces)
      view = stepView(view, world, piece.keys, piece.seconds)
    done = frame.done
    for (const key of frame.finished) {
      held.delete(key)
      finished.push(key)
    }
  }
  return { view, done, finished }
}

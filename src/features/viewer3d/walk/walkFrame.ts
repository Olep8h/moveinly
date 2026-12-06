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
  delta: number
}): WalkFrame {
  const { world, early } = args
  const held = new Set(args.held)
  let view = args.view
  let done = new Map(args.done)
  const finished: WalkKey[] = []
  let left = Math.min(Math.max(args.delta, 0), MAX_FRAME)
  while (left > 1e-9 && held.size > 0) {
    const seconds = Math.min(left, FRAME_PIECE)
    left -= seconds
    const frame = framePieces(held, done, early, seconds)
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

// The beat of a film's music in a scene's own time, and a scene's accents moved onto it. Beat 0 is
// the film's first frame (`Music.fromSeconds` starts the track on a beat). Without a beat nothing
// moves: a film without music keeps its timings to the millisecond.
import { FPS, SPRING, springFrom } from '../motion/time'

export interface Beat {
  /** A beat's length in the scene's milliseconds. */
  everyMs: number
  /** When beat 0 was, in the scene's milliseconds: before its start, or at it. */
  firstMs: number
}

/** The beat as a scene sees it that starts at `from` and plays its timings `speed` times faster. */
export function beatIn(
  bpm: number | undefined,
  from: number,
  speed = 1,
): Beat | null {
  if (!bpm) return null
  // `|| 0`: no minus zero for the film's first scene.
  const firstMs = -((from * 1000 * speed) / FPS) || 0
  return { everyMs: (60_000 * speed) / bpm, firstMs }
}

/**
 * The beat nearest to `ms`, at most `earlier` before it and `later` after it; with none there the
 * nearest half beat; with none of those either, `ms` as it was.
 */
export function onBeat(
  ms: number,
  room: { earlier: number; later: number },
  beat: Beat | null,
): number {
  if (!beat) return ms
  for (const step of [beat.everyMs, beat.everyMs / 2]) {
    const nearest = [Math.floor, Math.ceil]
      .map((round) => beat.firstMs + round((ms - beat.firstMs) / step) * step)
      .filter((at) => at >= ms - room.earlier && at <= ms + room.later)
      .sort((a, b) => Math.abs(a - ms) - Math.abs(b - ms))
    if (nearest.length > 0) return nearest[0]
  }
  return ms
}

/** How long a piece is on its way before it touches down (the `land` spring first reaches its end). */
export const TOUCHDOWN_MS = (() => {
  let ms = 0
  while (springFrom(ms, 0, SPRING.land) < 1) ms++
  return ms
})()

/**
 * When the first of `count` pieces starts and how far apart they follow, so that the first and the
 * last one touch down on the beat, close to how it was without it.
 */
export function cascadeOnBeat(
  count: number,
  plain: { firstMs: number; eachMs: number },
  beat: Beat | null,
): { firstMs: number; eachMs: number } {
  if (!beat || count < 2) return plain
  const down = onBeat(
    plain.firstMs + TOUCHDOWN_MS,
    { earlier: plain.firstMs, later: 250 },
    beat,
  )
  const half = beat.everyMs / 2
  const halves = Math.max(1, Math.round(((count - 1) * plain.eachMs) / half))
  return {
    firstMs: down - TOUCHDOWN_MS,
    eachMs: (halves * half) / (count - 1),
  }
}

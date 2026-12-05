import { SOFA_START, toPx } from './sofaPlay'
import type { Point } from '#/domain'

/**
 * H2's demo (owner, 2026-12-05): before the sofa is handed over, the picture shows what it does. A
 * cursor takes the sofa where it fits, moves it into the door's swing (it turns red, "Blocks the
 * door"), holds it there, and takes it on to a good place ("Fits"). Pure: where everything is at a
 * time; `useStepDemo` plays it once, and a click or a key ends it.
 */

/** The whole demo, in ms (at most 5 s, as every demo on the home page). */
export const SOFA_DEMO_MS = 4500

/** Where the demo leaves the sofa: against the top wall, clear of the door and the table. */
export const SOFA_DEMO_END: Point = { x: 2600, y: 480 }

/** In front of the door: in its swing, clear of the walls and the table. */
const AT_DOOR: Point = { x: 2990, y: 2045 }
/** Along the top wall first, so the way to the door never crosses the table. */
const TOP_RIGHT: Point = { x: AT_DOOR.x, y: SOFA_START.y }

/** The sofa's way: from one place to the next between two times (ms). */
const WAY: ReadonlyArray<{ from: number; to: number; a: Point; b: Point }> = [
  { from: 700, to: 1400, a: SOFA_START, b: TOP_RIGHT },
  { from: 1400, to: 2200, a: TOP_RIGHT, b: AT_DOOR },
  { from: 3100, to: 3900, a: AT_DOOR, b: SOFA_DEMO_END },
]

/** The cursor comes in (from `CURSOR_FROM`), presses, lets go, and leaves. */
const CURSOR_IN = { from: 0, to: 500 }
const PRESS = { from: 600, to: 3950 }
const CURSOR_OUT = { from: 4100, to: SOFA_DEMO_MS }
const CURSOR_FROM: Point = { x: 320, y: 214 }
/** Where on the sofa the cursor holds it, from its middle (px), clear of its size label. */
const GRIP: Point = { x: 34, y: 12 }

const easeInOut = (share: number) =>
  share < 0.5 ? 2 * share * share : 1 - (-2 * share + 2) ** 2 / 2

const shareOf = (ms: number, span: { from: number; to: number }) =>
  Math.min(1, Math.max(0, (ms - span.from) / (span.to - span.from)))

const between = (a: Point, b: Point, share: number): Point => ({
  x: Math.round(a.x + (b.x - a.x) * share),
  y: Math.round(a.y + (b.y - a.y) * share),
})

export interface SofaDemoFrame {
  /** The sofa's middle, in mm. */
  sofa: Point
  /** The cursor, in the picture's pixels; null once it has left. */
  cursor: { at: Point; pressed: boolean; opacity: number } | null
}

/** The demo `ms` after it started. */
export function sofaDemoAt(ms: number): SofaDemoFrame {
  let sofa = SOFA_START
  for (const leg of WAY)
    if (ms >= leg.from)
      sofa = between(leg.a, leg.b, easeInOut(shareOf(ms, leg)))
  if (ms >= SOFA_DEMO_MS) return { sofa: SOFA_DEMO_END, cursor: null }
  const sofaPx = toPx(sofa)
  const grip = { x: sofaPx.x + GRIP.x, y: sofaPx.y + GRIP.y }
  const coming = easeInOut(shareOf(ms, CURSOR_IN))
  const leaving = easeInOut(shareOf(ms, CURSOR_OUT))
  const at =
    ms < CURSOR_OUT.from
      ? between(CURSOR_FROM, grip, coming)
      : between(grip, { x: grip.x + 24, y: grip.y + 18 }, leaving)
  return {
    sofa,
    cursor: {
      at,
      pressed: ms >= PRESS.from && ms < PRESS.to,
      opacity: Math.min(coming * 2, 1) * (1 - leaving),
    },
  }
}

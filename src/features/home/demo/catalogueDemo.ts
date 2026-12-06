import { between, easeInOut, shareOf } from './timing'
import type { Point } from '#/domain'

/**
 * Step 6's demo (owner's night list, 2026-12-05): the place on the plan shows, the catalogue's cards
 * that fit come in one after the other, and a cursor picks the first: its card and its outline on
 * the plan turn blue. Pure: what is shown at a time; `useStepDemo` plays it once.
 */

/** The whole demo, ms (at most 5 s). */
export const CATALOGUE_DEMO_MS = 4000

const PLACE = { from: 200, to: 700 }
const CARDS = [
  { from: 900, to: 1300 },
  { from: 1250, to: 1650 },
] as const
const CURSOR_IN = { from: 1600, to: 2200 }
const PRESS = { from: 2250, to: 2450 }
/** Picked as the press ends. */
const CHOSEN_AT = 2400
const CURSOR_OUT = { from: 3000, to: 3500 }
const CURSOR_FROM: Point = { x: 336, y: 222 }
/** On the first card, clear of its text (picture px). */
const ON_CARD: Point = { x: 300, y: 58 }

export interface CatalogueDemoFrame {
  /** The place's outline on the plan. */
  place: number
  /** Each card's opacity (they also rise a little as they come). */
  cards: [number, number]
  /** The first card is picked: it and the outline on the plan are blue. */
  chosen: boolean
  cursor: { at: Point; pressed: boolean; opacity: number } | null
}

/** The demo `ms` after it started. */
export function catalogueDemoAt(ms: number): CatalogueDemoFrame {
  const frame = {
    place: easeInOut(shareOf(ms, PLACE)),
    cards: [
      easeInOut(shareOf(ms, CARDS[0])),
      easeInOut(shareOf(ms, CARDS[1])),
    ] as [number, number],
    chosen: ms >= CHOSEN_AT,
  }
  if (ms >= CURSOR_OUT.to || ms < CURSOR_IN.from)
    return { ...frame, cursor: null }
  const coming = easeInOut(shareOf(ms, CURSOR_IN))
  const leaving = easeInOut(shareOf(ms, CURSOR_OUT))
  return {
    ...frame,
    cursor: {
      at:
        ms < CURSOR_OUT.from
          ? between(CURSOR_FROM, ON_CARD, coming)
          : between(ON_CARD, { x: ON_CARD.x + 20, y: ON_CARD.y + 16 }, leaving),
      pressed: ms >= PRESS.from && ms < PRESS.to,
      opacity: Math.min(coming * 2, 1) * (1 - leaving),
    },
  }
}

import { easeInOut, shareOf } from './timing'

/**
 * Step 5's demo (owner's night list, 2026-12-05: the same mechanism as step 4): a shop's link is
 * typed in, read, and becomes a card with its picture, name, size and price. Pure: what is shown at a
 * time; `useStepDemo` plays it once.
 */

/** The whole demo, ms (at most 5 s). */
export const PRODUCT_DEMO_MS = 4200
export const PRODUCT_LINK = 'bonami.cz/p/sofa-lido'

const TYPING = { from: 300, to: 1500 }
/** The link is read: three dots. */
const READING = { from: 1600, to: 2300 }
const CARD = { from: 2250, to: 2550 }
const PICTURE = { from: 2450, to: 2750 }
const NAME = { from: 2650, to: 2950 }
const SIZE = { from: 2850, to: 3150 }
const PRICE = { from: 3050, to: 3350 }

export interface ProductDemoFrame {
  /** What the field shows so far. */
  typed: string
  /** The field's caret, while it is typed into. */
  caret: boolean
  /** The reading dots' opacity. */
  reading: number
  /** The opacity of the card and of each of its parts (they also rise a little as they come). */
  card: number
  picture: number
  name: number
  size: number
  price: number
}

const fade = (ms: number, span: { from: number; to: number }) =>
  easeInOut(shareOf(ms, span))

/** The demo `ms` after it started. */
export function productDemoAt(ms: number): ProductDemoFrame {
  const letters = Math.floor(shareOf(ms, TYPING) * PRODUCT_LINK.length)
  const isReading = ms >= READING.from && ms < READING.to
  return {
    typed: PRODUCT_LINK.slice(0, letters),
    caret: ms >= TYPING.from - 200 && ms < READING.from,
    reading: isReading ? 1 : 0,
    card: fade(ms, CARD),
    picture: fade(ms, PICTURE),
    name: fade(ms, NAME),
    size: fade(ms, SIZE),
    price: fade(ms, PRICE),
  }
}

// Facts a kind's own filter needs (review 2026-11-30, 1.3), worked out at import: how many sit at
// a table or on a sofa, and a bed's mattress width. A feed parameter wins; otherwise the number
// comes from the size (marked `size`, shown with "≈"). Sizes in mm. See
// docs/superpowers/specs/2026-11-30-catalogue-page-b-design.md.
import { MATTRESS_WIDTHS } from '#/domain'
import type { MattressWidth } from '#/domain'

export type FeedParam = { name: string; value: string }

const SEAT_WORDS = ['osob', 'osôb', 'míst', 'miest', 'sedad', 'sedac']
const MAX_SEATS = 20

/** "Počet osob: pro 6 osob" → 6; null when no seat parameter gives a number of 1-20. */
export function feedSeats(params: readonly FeedParam[]): number | null {
  for (const { name, value } of params) {
    const label = name.trim().toLowerCase()
    if (!label.startsWith('počet ')) continue
    if (!SEAT_WORDS.some((word) => label.includes(word))) continue
    const number = /\d+/.exec(value)
    if (!number) continue
    const seats = Number(number[0])
    if (seats >= 1 && seats <= MAX_SEATS) return seats
  }
  return null
}

const PER_PERSON = 600

/** A rectangular table: 60 cm a person along the long sides, an end each from 160 x 80 cm. */
export function tableSeats(width: number, depth: number): number | null {
  const long = Math.max(width, depth)
  const short = Math.min(width, depth)
  if (long - short <= 50) return short >= 700 ? 4 : 2
  const perSide = Math.floor(long / PER_PERSON)
  const sides = short < 650 ? 1 : 2
  const ends = long >= 1600 && short >= 800 ? 2 : 0
  const seats = perSide * sides + ends
  return seats > 0 ? seats : null
}

/** A round table: its circumference by 60 cm, rounded down. */
export function roundTableSeats(diameter: number): number | null {
  const seats = Math.floor((Math.PI * diameter) / PER_PERSON)
  return seats > 0 ? seats : null
}

/** A sofa (owner, 2026-11-30): up to 175 cm 2, up to 230 cm 3, beyond 4. */
export function sofaSeats(width: number): number {
  if (width <= 1750) return 2
  if (width <= 2300) return 3
  return 4
}

function seatsFromSize(
  kind: string,
  { width, depth }: { width: number | null; depth: number | null },
): number | null {
  switch (kind) {
    case 'table':
      return width !== null && depth !== null ? tableSeats(width, depth) : null
    case 'table_round': {
      const diameter = width ?? depth
      return diameter !== null ? roundTableSeats(diameter) : null
    }
    case 'sofa':
    case 'sofa_bed':
      return width !== null ? sofaSeats(width) : null
    default:
      // Corner and U sofas: their seats are the shop's word only.
      return null
  }
}

/**
 * Kinds whose seats are stored. Corner and U sofas keep the feed's word for the card, though
 * they have no seats filter (`kindFilterFor`): too few of them would pass it.
 */
const SEAT_KINDS: ReadonlySet<string> = new Set([
  'table',
  'table_round',
  'sofa',
  'sofa_bed',
  'sofa_corner',
  'sofa_u',
])

/** Seats of a table or a sofa: the feed's parameter, else worked out from the size; null otherwise. */
export function seatsOf(
  kind: string,
  params: readonly FeedParam[],
  sizes: { width: number | null; depth: number | null },
): { seats: number; source: 'feed' | 'size' } | null {
  if (!SEAT_KINDS.has(kind)) return null
  const fromFeed = feedSeats(params)
  if (fromFeed !== null) return { seats: fromFeed, source: 'feed' }
  const fromSize = seatsFromSize(kind, sizes)
  return fromSize !== null ? { seats: fromSize, source: 'size' } : null
}

/** "180x200", "160 × 200": a mattress's width and length in cm. */
const MATTRESS_IN_NAME = /(?<!\d)(\d{2,3})\s?[x×]\s?(\d{3})(?!\d)/g
/** How much wider than its mattress a bed's frame may be. */
const MAX_FRAME = 150

const isMattressWidth = (width: number): width is MattressWidth =>
  (MATTRESS_WIDTHS as readonly number[]).includes(width)

/**
 * A bed's mattress width in mm: the size in its name when it has one (a size that is not a
 * standard width gives null: the name is more exact than the frame), else the widest standard
 * mattress the bed's width holds with a frame of at most 15 cm.
 */
export function mattressWidthOf(
  kind: string,
  name: string,
  width: number | null,
): MattressWidth | null {
  if (kind !== 'bed' && kind !== 'bed_single') return null
  for (const match of name.matchAll(MATTRESS_IN_NAME)) {
    const length = Number(match[2])
    if (length < 190 || length > 220) continue
    const mattress = Number(match[1]) * 10
    return isMattressWidth(mattress) ? mattress : null
  }
  if (width === null) return null
  const fits = MATTRESS_WIDTHS.filter(
    (standard) => standard <= width && width - standard <= MAX_FRAME,
  )
  return fits.length > 0 ? fits[fits.length - 1] : null
}

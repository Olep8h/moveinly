// The filter each catalogue kind has of its own (review 2026-11-30, 1.3): seats at a table or on
// a sofa, a bed's mattress width, a wardrobe's width. Sizes are in mm; centimetres appear only on
// screen and in the address. See docs/superpowers/specs/2026-11-30-catalogue-page-b-design.md.

export type KindFilterId =
  'table-seats' | 'sofa-seats' | 'mattress' | 'wardrobe-width'

const FILTER_OF: Readonly<Record<string, KindFilterId>> = {
  table: 'table-seats',
  table_round: 'table-seats',
  sofa: 'sofa-seats',
  sofa_bed: 'sofa-seats',
  // No seats filter for corner and U sofas: their seats come only from the feed (`seatsOf` does
  // not work them out from the size), which rarely states them, so the filter would find nothing.
  bed: 'mattress',
  bed_single: 'mattress',
  wardrobe: 'wardrobe-width',
}

/** The kind's own filter; null for a kind that has none (desks, coffee tables, benches, corner sofas...). */
export function kindFilterFor(kind: string): KindFilterId | null {
  return Object.hasOwn(FILTER_OF, kind) ? FILTER_OF[kind] : null
}

/** "2+, 4+, 6+, 8+" at a table. */
export const TABLE_SEAT_OPTIONS = [2, 4, 6, 8] as const
/** "2+, 3+, 4+" on a sofa. */
export const SOFA_SEAT_OPTIONS = [2, 3, 4] as const

/** Standard mattress widths, mm. */
export const MATTRESS_WIDTHS = [900, 1200, 1400, 1600, 1800, 2000] as const
export type MattressWidth = (typeof MATTRESS_WIDTHS)[number]

export const WIDTH_BAND_IDS = [
  'to-80',
  '80-120',
  '120-160',
  'over-160',
] as const
export type WidthBand = (typeof WIDTH_BAND_IDS)[number]

/** A wardrobe's width band, mm: wider than `above` (exclusive), up to `upTo` (inclusive). */
export const WIDTH_BANDS: Readonly<
  Record<WidthBand, { above: number | null; upTo: number | null }>
> = {
  'to-80': { above: null, upTo: 800 },
  '80-120': { above: 800, upTo: 1200 },
  '120-160': { above: 1200, upTo: 1600 },
  'over-160': { above: 1600, upTo: null },
}

export function inWidthBand(width: number, band: WidthBand): boolean {
  const { above, upTo } = WIDTH_BANDS[band]
  return (above === null || width > above) && (upTo === null || width <= upTo)
}

// The kind's own filter as a person sets it (review 2026-11-30, 1.3): seats at a table or on a
// sofa, a bed's mattress width, a wardrobe's width band. A kind has at most one; a value set for
// another kind (carried over, or typed into the address) is never sent (Review Focus 4).
import {
  MATTRESS_WIDTHS,
  SOFA_SEAT_OPTIONS,
  TABLE_SEAT_OPTIONS,
  WIDTH_BAND_IDS,
  kindFilterFor,
} from '#/domain'
import { m } from '#/paraglide/messages'
import type { KindFilterId, MattressWidth, WidthBand } from '#/domain'

export interface KindChoice {
  minSeats?: number
  /** mm */
  mattressWidth?: MattressWidth
  widthBand?: WidthBand
}

/** The values the kind's filter offers: seats, mattress widths (mm) or width bands. */
export function kindFilterOptions(
  id: KindFilterId,
): readonly number[] | readonly WidthBand[] {
  if (id === 'table-seats') return TABLE_SEAT_OPTIONS
  if (id === 'sofa-seats') return SOFA_SEAT_OPTIONS
  if (id === 'mattress') return MATTRESS_WIDTHS
  return WIDTH_BAND_IDS
}

const isOption = (id: KindFilterId, value: number | string): boolean =>
  (kindFilterOptions(id) as readonly (number | string)[]).includes(value)

/** Only what the kind's filter allows, and only one of its options; empty for any other kind. */
export function kindChoiceFor(choice: KindChoice, kind: string): KindChoice {
  const id = kindFilterFor(kind)
  if (id === 'table-seats' || id === 'sofa-seats')
    return choice.minSeats !== undefined && isOption(id, choice.minSeats)
      ? { minSeats: choice.minSeats }
      : {}
  if (id === 'mattress')
    return choice.mattressWidth !== undefined &&
      isOption(id, choice.mattressWidth)
      ? { mattressWidth: choice.mattressWidth }
      : {}
  if (id === 'wardrobe-width')
    return choice.widthBand !== undefined && isOption(id, choice.widthBand)
      ? { widthBand: choice.widthBand }
      : {}
  return {}
}

const BAND_LABELS: Record<WidthBand, () => string> = {
  'to-80': m.catalogue_band_to_80,
  '80-120': m.catalogue_band_80_120,
  '120-160': m.catalogue_band_120_160,
  'over-160': m.catalogue_band_over_160,
}

/** "up to 80 cm", "80–120 cm". */
export const bandLabel = (band: WidthBand): string => BAND_LABELS[band]()

/** One option's label in the filter: "6+", "160 cm", "80–120 cm". */
export function optionLabel(id: KindFilterId, value: number | string): string {
  if (id === 'mattress') return `${Number(value) / 10} cm`
  if (id === 'wardrobe-width') return bandLabel(value as WidthBand)
  return `${value}+`
}

/** The chip of the kind's filter in use ("6+ seats", "Mattress 160 cm", "Width 80–120 cm"); null when none. */
export function kindChipLabel(choice: KindChoice, kind: string): string | null {
  const allowed = kindChoiceFor(choice, kind)
  if (allowed.minSeats !== undefined)
    return m.catalogue_chip_seats({ count: allowed.minSeats })
  if (allowed.mattressWidth !== undefined)
    return m.catalogue_mattress({ width: allowed.mattressWidth / 10 })
  if (allowed.widthBand !== undefined)
    return m.catalogue_chip_width({ band: bandLabel(allowed.widthBand) })
  return null
}

/** The legend of the kind's filter. */
export function kindFilterLegend(id: KindFilterId): string {
  if (id === 'mattress') return m.catalogue_filter_mattress()
  if (id === 'wardrobe-width') return m.catalogue_filter_width()
  return m.catalogue_filter_seats()
}

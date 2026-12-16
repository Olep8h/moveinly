// The form of "From the size of your flat": what is typed, read into a flat's box. Pure.
import {
  DEFAULT_CEILING_HEIGHT,
  LAYOUTS,
  flatSides,
  flatWidthRange,
  mmToM,
  parseFlatArea,
  parseLengthToMm,
} from '#/domain'
import type { Layout } from '#/domain'

export interface TemplateFields {
  area: string
  layout: Layout
  /** Metres; empty: the usual shape. */
  width: string
  /** Metres. */
  ceiling: string
}

export const EMPTY_TEMPLATE: TemplateFields = {
  area: '',
  layout: 'other',
  width: '',
  ceiling: String(mmToM(DEFAULT_CEILING_HEIGHT)),
}

const MIN_CEILING_MM = 2000
const MAX_CEILING_MM = 5000

export type TemplateField = 'area' | 'width' | 'ceiling'

export interface TemplateReading {
  /** Each field that cannot be used, in the order of the form. */
  errors: Partial<Record<TemplateField, TemplateField>>
  areaM2: number | null
  /** The box, as soon as the area is known. */
  sides: { width: number; depth: number } | null
  /** The width asked for, when it can be used. */
  width: number | undefined
  ceilingHeight: number | null
}

export function readTemplate(fields: TemplateFields): TemplateReading {
  const areaM2 = parseFlatArea(fields.area)
  const errors: TemplateReading['errors'] = {}
  if (areaM2 === null) errors.area = 'area'

  let width: number | undefined
  if (fields.width.trim() !== '') {
    const typed = parseLengthToMm(fields.width, 'm')
    const range = areaM2 === null ? null : flatWidthRange(areaM2)
    if (
      typed === null ||
      (range !== null && (typed < range.min || typed > range.max))
    )
      errors.width = 'width'
    else width = typed
  }

  const ceiling = parseLengthToMm(fields.ceiling, 'm', { min: MIN_CEILING_MM })
  const ceilingHeight =
    ceiling === null || ceiling > MAX_CEILING_MM ? null : ceiling
  if (ceilingHeight === null) errors.ceiling = 'ceiling'

  return {
    errors,
    areaM2,
    sides: areaM2 === null ? null : flatSides(areaM2, width),
    width,
    ceilingHeight,
  }
}

/** The slider goes in steps of this, mm. */
const SLIDER_STEP = 100
/** The longest box the slider makes: four times as long as it is deep, either way. */
const SLIDER_RATIO = 4

/** The slider that changes the box's shape while its area stays. */
export function widthSlider(areaM2: number, width: number) {
  const range = flatWidthRange(areaM2)
  const square = Math.sqrt(areaM2 * 1e6)
  const up = (mm: number) => Math.ceil(mm / SLIDER_STEP) * SLIDER_STEP
  const down = (mm: number) => Math.floor(mm / SLIDER_STEP) * SLIDER_STEP
  const min = up(Math.max(range.min, square / Math.sqrt(SLIDER_RATIO)))
  const max = down(Math.min(range.max, square * Math.sqrt(SLIDER_RATIO)))
  return {
    min,
    max,
    step: SLIDER_STEP,
    value: Math.min(Math.max(width, min), max),
  }
}

/** A Czech flat is named by rooms and kitchen, an English one by bedrooms (a studio is 1+kk). */
export function layoutChoices(locale: string): Layout[] {
  return LAYOUTS.filter((layout) =>
    layout === 'other'
      ? true
      : locale === 'cs'
        ? layout !== '5+kk'
        : layout.endsWith('kk'),
  )
}

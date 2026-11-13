export type LengthUnit = 'mm' | 'cm' | 'm'

const MM_PER_UNIT: Record<LengthUnit, number> = { mm: 1, cm: 10, m: 1000 }
const MAX_FRACTION_DIGITS: Record<LengthUnit, number> = { mm: 0, cm: 1, m: 2 }
const MM2_PER_M2 = 1_000_000
const PLAIN_DECIMAL = /^-?\d+(?:[.,]\d+)?$/

/** Rounds to an integer and turns -0 into 0. */
function toIntegerMm(value: number): number {
  return Math.round(value) + 0
}

export function mmToCm(mm: number): number {
  return mm / MM_PER_UNIT.cm
}

export function cmToMm(cm: number): number {
  return toIntegerMm(cm * MM_PER_UNIT.cm)
}

export function mmToM(mm: number): number {
  return mm / MM_PER_UNIT.m
}

export function mToMm(m: number): number {
  return toIntegerMm(m * MM_PER_UNIT.m)
}

/**
 * Parses a length typed by the user into integer millimetres.
 * Accepts a plain decimal number with "." or "," as the separator and no unit suffix.
 * Returns null for anything else, or when the result is below `min` (1 mm by default).
 */
export function parseLengthToMm(
  text: string,
  unit: LengthUnit,
  options: { min?: number } = {},
): number | null {
  const { min = 1 } = options
  const trimmed = text.trim()
  if (!PLAIN_DECIMAL.test(trimmed)) return null

  const mm = toIntegerMm(Number(trimmed.replace(',', '.')) * MM_PER_UNIT[unit])
  if (!Number.isFinite(mm) || mm < min) return null
  return mm
}

export function formatLength(
  mm: number,
  options: { unit: LengthUnit; locale: string; withUnit?: boolean },
): string {
  const { unit, locale, withUnit = false } = options
  const text = new Intl.NumberFormat(locale, {
    maximumFractionDigits: MAX_FRACTION_DIGITS[unit],
    useGrouping: false,
  }).format(mm / MM_PER_UNIT[unit])
  return withUnit ? `${text} ${unit}` : text
}

/** Formats an area given in square millimetres as square metres, e.g. "12.35 m²". */
export function formatArea(mm2: number, locale: string): string {
  const text = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: false,
  }).format(mm2 / MM2_PER_M2)
  return `${text} m²`
}

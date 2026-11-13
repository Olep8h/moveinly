import { describe, expect, it } from 'vitest'
import {
  cmToMm,
  formatArea,
  formatLength,
  mToMm,
  mmToCm,
  mmToM,
  parseLengthToMm,
} from './units'

describe('conversion', () => {
  it('converts to integer millimetres', () => {
    expect(cmToMm(350)).toBe(3500)
    expect(cmToMm(12.34)).toBe(123)
    expect(mToMm(3.5)).toBe(3500)
  })

  it('converts from millimetres', () => {
    expect(mmToCm(3505)).toBe(350.5)
    expect(mmToM(3500)).toBe(3.5)
  })
})

describe('parseLengthToMm', () => {
  it.each([
    ['350', 'cm', 3500],
    ['3,5', 'm', 3500],
    ['3.5', 'm', 3500],
    [' 350 ', 'cm', 3500],
    ['12.34', 'cm', 123],
    ['900', 'mm', 900],
  ] as const)('parses %j %s', (text, unit, expected) => {
    expect(parseLengthToMm(text, unit)).toBe(expected)
  })

  it.each([
    '',
    'abc',
    '1e3',
    '1 000',
    '3.5.1',
    '0',
    '-5',
    '350cm',
    'Infinity',
    '.5',
    '5.',
  ])('rejects %j', (text) => {
    expect(parseLengthToMm(text, 'cm')).toBeNull()
  })

  it('honours a custom minimum', () => {
    expect(parseLengthToMm('0', 'cm', { min: 0 })).toBe(0)
    expect(parseLengthToMm('-5', 'cm', { min: -Infinity })).toBe(-50)
    expect(parseLengthToMm('-5', 'cm', { min: 0 })).toBeNull()
  })

  it('rounds half a millimetre up', () => {
    expect(parseLengthToMm('12.36', 'cm')).toBe(124)
  })

  it('rejects a number too large to be an exact integer', () => {
    expect(parseLengthToMm('99999999999999999999999', 'mm')).toBeNull()
    expect(parseLengthToMm('9007199254740993', 'm')).toBeNull()
  })

  it('never returns negative zero', () => {
    expect(Object.is(parseLengthToMm('-0', 'cm', { min: 0 }), 0)).toBe(true)
  })
})

describe('formatLength', () => {
  it('formats without trailing zeros', () => {
    expect(formatLength(3500, { unit: 'cm', locale: 'en' })).toBe('350')
    expect(formatLength(3505, { unit: 'cm', locale: 'en' })).toBe('350.5')
    expect(formatLength(1234567, { unit: 'mm', locale: 'en' })).toBe('1234567')
  })

  it('uses the locale decimal separator', () => {
    expect(formatLength(3506, { unit: 'm', locale: 'cs' })).toBe('3,51')
  })

  it('does not show a minus sign on a value that rounds to zero', () => {
    expect(formatLength(-4, { unit: 'm', locale: 'en' })).toBe('0')
    expect(formatLength(-3500, { unit: 'm', locale: 'en' })).toBe('-3.5')
  })

  it('appends the unit on request', () => {
    expect(
      formatLength(3500, { unit: 'm', locale: 'en', withUnit: true }),
    ).toBe('3.5 m')
  })
})

describe('formatArea', () => {
  it('formats square metres with two decimals', () => {
    expect(formatArea(12_345_678, 'en')).toBe('12.35 m²')
    expect(formatArea(12_000_000, 'cs')).toBe('12,00 m²')
    expect(formatArea(-1, 'en')).toBe('0.00 m²')
  })
})

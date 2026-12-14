import { describe, expect, it } from 'vitest'
import {
  countedTo,
  formatCrowns,
  formatMetres,
  formatSquareMetres,
} from './format'

describe('formatCrowns', () => {
  it('writes crowns the Czech way', () => {
    expect(formatCrowns(48_900, 'cs')).toBe('48 900 Kč')
  })

  it('writes crowns the English way', () => {
    expect(formatCrowns(48_900, 'en')).toBe('CZK 48,900')
  })
})

describe('formatMetres', () => {
  it('uses the decimal comma in Czech', () => {
    expect(formatMetres(8450, 'cs')).toBe('8,45 m')
    expect(formatMetres(8450, 'en')).toBe('8.45 m')
  })
})

describe('formatSquareMetres', () => {
  it('gives square metres with two decimals', () => {
    expect(formatSquareMetres(27_280_000, 'cs')).toBe('27,28 m²')
  })
})

describe('countedTo', () => {
  it('counts up in whole steps and stops at the target', () => {
    expect(countedTo(48_900, 0)).toBe(0)
    expect(countedTo(48_900, 0.5, 100)).toBe(24_500)
    expect(countedTo(48_900, 0.999, 100)).toBe(48_900)
    expect(countedTo(48_900, 1.2, 100)).toBe(48_900)
  })
})

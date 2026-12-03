import { describe, expect, it } from 'vitest'
import { COUNTRY_CODES, countryOptions, knownCountry } from './countries'

describe('countryOptions', () => {
  it('names Czechia in Czech and sorts by the Czech names', () => {
    const options = countryOptions('cs')
    expect(options.find((option) => option.code === 'CZ')?.name).toBe('Česko')
    const names = options.map((option) => option.name)
    const collator = new Intl.Collator('cs')
    expect([...names].sort((a, b) => collator.compare(a, b))).toEqual(names)
  })

  it('names them in English for English pages', () => {
    const options = countryOptions('en')
    expect(options.find((option) => option.code === 'CZ')?.name).toBe('Czechia')
    expect(options.find((option) => option.code === 'PL')?.name).toBe('Poland')
  })

  it('offers every code once', () => {
    const codes = countryOptions('en').map((option) => option.code)
    expect(new Set(codes).size).toBe(COUNTRY_CODES.length)
    expect(COUNTRY_CODES.every((code) => /^[A-Z]{2}$/.test(code))).toBe(true)
  })
})

describe('knownCountry', () => {
  it('takes an offered code in any case', () => {
    expect(knownCountry('pl')).toBe('PL')
    expect(knownCountry('XK')).toBe('XK')
  })

  it('refuses what the form does not offer', () => {
    expect(knownCountry('XX')).toBeNull()
    expect(knownCountry('T1')).toBeNull()
    expect(knownCountry(null)).toBeNull()
    expect(knownCountry('')).toBeNull()
  })
})

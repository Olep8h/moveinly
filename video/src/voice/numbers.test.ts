import { describe, expect, it } from 'vitest'
import { numberInWords } from './numbers'

describe('numberInWords', () => {
  it.each([
    [0, 'nula'],
    [5, 'pět'],
    [14, 'čtrnáct'],
    [21, 'dvacet jedna'],
    [100, 'sto'],
    [220, 'dvě stě dvacet'],
    [300, 'tři sta'],
    [512, 'pět set dvanáct'],
    [1000, 'tisíc'],
    [2000, 'dva tisíce'],
    [5000, 'pět tisíc'],
    [48900, 'čtyřicet osm tisíc devět set'],
  ])('%i is "%s"', (number, words) => {
    expect(numberInWords(number)).toBe(words)
  })
})

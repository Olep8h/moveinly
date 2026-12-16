import { describe, expect, it } from 'vitest'
import { digitOf, typedEnd, withDigits } from './typedLength'

const a = { x: 1000, y: 1000 }

describe('a length typed while drawing', () => {
  it('puts the end that far, the way the pointer is', () => {
    expect(typedEnd('line', a, { x: 1500, y: 1000 }, '250')).toEqual({
      x: 3500,
      y: 1000,
    })
    expect(typedEnd('line', a, { x: 1300, y: 600 }, '100,5')).toEqual({
      x: 1603,
      y: 196,
    })
    // The pointer has not moved yet: to the right.
    expect(typedEnd('line', a, a, '100')).toEqual({ x: 2000, y: 1000 })
  })
  it('takes the two sides of a rectangle, whichever way it is pulled', () => {
    for (const text of ['400 × 300', '400x300', '400*300', '400 300'])
      expect(typedEnd('rect', a, { x: 900, y: 1200 }, text)).toEqual({
        x: -3000,
        y: 4000,
      })
  })
  it('refuses what is not a length', () => {
    for (const text of ['', 'abc', '0', '4 5 6', '-20'])
      expect(typedEnd('rect', a, a, text)).toBeNull()
    expect(typedEnd('rect', a, a, '400')).toBeNull()
    expect(typedEnd('line', a, a, '400 300')).toBeNull()
  })
})

describe('digits on a Czech keyboard', () => {
  it('are the digit row, whatever it types', () => {
    expect(digitOf({ key: 'š', code: 'Digit3' })).toBe('3')
    expect(digitOf({ key: '7', code: 'Numpad7' })).toBe('7')
    expect(digitOf({ key: '+', code: 'NumpadAdd' })).toBeNull()
    expect(digitOf({ key: 'w', code: 'KeyW' })).toBeNull()
    expect(withDigits('čřé × šéé')).toBe('450 × 300')
  })
})

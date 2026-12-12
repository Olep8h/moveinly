import { describe, expect, it } from 'vitest'
import { moveDelta, sizeLine, stepText } from './itemSheetView'

describe('moveDelta', () => {
  it('moves by the step along the screen’s axes', () => {
    expect(moveDelta('left', 10)).toEqual({ x: -10, y: 0 })
    expect(moveDelta('right', 100)).toEqual({ x: 100, y: 0 })
    expect(moveDelta('up', 10)).toEqual({ x: 0, y: -10 })
    expect(moveDelta('down', 100)).toEqual({ x: 0, y: 100 })
  })
})

describe('sizeLine', () => {
  it('reads width, depth and height in centimetres', () => {
    expect(sizeLine({ width: 2200, depth: 950, height: 800 }, 'en')).toBe(
      '220 × 95 × 80 cm',
    )
    expect(sizeLine({ width: 2205, depth: 950, height: 800 }, 'cs')).toBe(
      '220,5 × 95 × 80 cm',
    )
  })
})

describe('stepText', () => {
  it('names the step with its unit', () => {
    expect(stepText(10, 'en')).toBe('1 cm')
    expect(stepText(100, 'cs')).toBe('10 cm')
  })
})

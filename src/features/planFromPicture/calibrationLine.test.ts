import { describe, expect, it } from 'vitest'
import {
  NO_LINE,
  clickLine,
  endStep,
  isComplete,
  middleLine,
  moveEnd,
} from './calibrationLine'

const sheet = { width: 2000, height: 1000 }

describe('marking a known length', () => {
  it('takes two clicks, and a third starts again', () => {
    const one = clickLine(NO_LINE, { x: 10, y: 10 })
    expect(isComplete(one)).toBe(false)
    expect(clickLine(one, { x: 10, y: 10 })).toBe(one)
    const two = clickLine(one, { x: 200, y: 10 })
    expect(isComplete(two)).toBe(true)
    expect(clickLine(two, { x: 5, y: 5 })).toEqual({
      a: { x: 5, y: 5 },
      b: null,
    })
  })
  it('can be placed and moved with the keyboard, on the sheet', () => {
    expect(middleLine(sheet)).toEqual({
      a: { x: 667, y: 500 },
      b: { x: 1333, y: 500 },
    })
    expect(endStep(sheet, false)).toBe(5)
    expect(endStep(sheet, true)).toBe(50)
    expect(moveEnd({ x: 2, y: 2 }, 'ArrowLeft', 5, sheet)).toEqual({
      x: 0,
      y: 2,
    })
    expect(moveEnd({ x: 2, y: 2 }, 'ArrowDown', 5, sheet)).toEqual({
      x: 2,
      y: 7,
    })
    expect(moveEnd({ x: 2, y: 2 }, 'Enter', 5, sheet)).toBeNull()
  })
})

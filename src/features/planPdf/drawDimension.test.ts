import { describe, expect, it } from 'vitest'
import { drawDimension, readableAngle } from './drawDimension'

describe('readableAngle', () => {
  it('never turns a number upside down', () => {
    expect(readableAngle({ x: 1, y: 0 })).toBe(0)
    expect(readableAngle({ x: -1, y: 0 })).toBe(0)
    // Up and down the sheet: both read from the right side.
    expect(readableAngle({ x: 0, y: 1 })).toBe(-90)
    expect(readableAngle({ x: 0, y: -1 })).toBe(-90)
    expect(readableAngle({ x: 1, y: 1 })).toBeCloseTo(45)
    expect(readableAngle({ x: -1, y: -1 })).toBeCloseTo(45)
  })
})

describe('drawDimension', () => {
  const line = {
    start: { x: 0, y: 100 },
    end: { x: 80, y: 100 },
    cuts: [0, 0.25, 0.55, 1],
    texts: ['100', '120', '180'],
    outward: { x: 0, y: -1 },
    offset: 4,
  }

  it('gives each size with the middle of its stretch, on the line', () => {
    const { numbers } = drawDimension(line)
    expect(numbers.map(({ text, at }) => [text, at])).toEqual([
      ['100', { x: 10, y: 96 }],
      ['120', { x: 32, y: 96 }],
      ['180', { x: 62, y: 96 }],
    ])
  })

  it('draws the line, and a tick and a thin line at every cut', () => {
    expect(drawDimension(line).lines).toHaveLength(1 + 4 * 2)
  })

  it('draws nothing for a line without length', () => {
    expect(drawDimension({ ...line, end: line.start })).toEqual({
      lines: [],
      numbers: [],
    })
  })
})

import { describe, expect, it } from 'vitest'
import { drawDimension, readableAngle } from './drawDimension'
import type { SheetShape } from './sheet'

const measure = (text: string, size: number) => text.length * size * 0.6

const texts = (shapes: SheetShape[]) =>
  shapes.flatMap((shape) => (shape.kind === 'text' ? [shape] : []))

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

  it('writes each size over the middle of its stretch, away from the wall', () => {
    const written = texts(drawDimension(line, measure))
    expect(written.map((text) => text.text)).toEqual(['100', '120', '180'])
    expect(written.map((text) => text.x)).toEqual([10, 32, 62])
    expect(written.every((text) => text.y < 96)).toBe(true)
  })

  it('moves a number that is wider than its stretch to the other side of the line', () => {
    const tight = {
      ...line,
      cuts: [0, 0.03, 0.06, 1],
      texts: ['5', '15', '380'],
    }
    const [first, second, third] = texts(
      drawDimension(tight, (text, size) => text.length * size),
    )
    expect(first.y).toBeGreaterThan(96)
    expect(second.y).toBeLessThan(96)
    expect(third.y).toBeLessThan(96)
  })

  it('draws nothing for a line without length', () => {
    expect(drawDimension({ ...line, end: line.start }, measure)).toEqual([])
  })
})

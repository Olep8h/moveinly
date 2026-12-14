import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { readWordmark, straightPathBox } from './wordmarkPaths'

const svg = readFileSync(
  new URL(
    '../../../docs/brand/wordmark/moveinly-wordmark-mono-0075de.svg',
    import.meta.url,
  ),
  'utf8',
)

describe('readWordmark', () => {
  it('reads the eight letters and the dimension line of the brand file', () => {
    const drawing = readWordmark(svg)
    expect(drawing.viewBox).toBe('0 0 991 256')
    expect(drawing.transform).toBe('scale(1.15003) translate(5.971 162.001)')
    expect(drawing.letters).toHaveLength(8)
    // The line under "in": from the "i" (518.69) to the "n" (666.5).
    expect(drawing.line.startsWith('M518.69 8.01H528.3')).toBe(true)
  })

  it('refuses something else', () => {
    expect(() => readWordmark('<svg></svg>')).toThrow()
  })
})

describe('straightPathBox', () => {
  it('finds the box of the dimension line', () => {
    expect(straightPathBox(readWordmark(svg).line)).toEqual({
      minX: 518.69,
      minY: 8.01,
      maxX: 666.5,
      maxY: 37.77,
    })
  })
})

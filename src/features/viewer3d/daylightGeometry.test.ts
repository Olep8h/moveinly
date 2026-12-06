import { describe, expect, it } from 'vitest'
import { DAYLIGHT, daylightGeometry } from './daylightGeometry'

describe('daylightGeometry', () => {
  it('adds the full light at the window and none at the far end', () => {
    const geometry = daylightGeometry({
      footprint: [
        { x: 0, y: 0 },
        { x: 1000, y: 0 },
        { x: 1000, y: 800 },
        { x: 0, y: 800 },
      ],
      from: { a: { x: 0, y: 0 }, b: { x: 1000, y: 0 } },
      strength: 0.5,
    })
    const position = geometry.getAttribute('position')
    const color = geometry.getAttribute('color')
    for (let i = 0; i < position.count; i++) {
      const y = position.getZ(i) * 1000
      const expected = y < 1 ? DAYLIGHT.r * 0.5 : 0
      expect(color.getX(i)).toBeCloseTo(expected, 6)
    }
  })
})

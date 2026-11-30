import { describe, expect, it } from 'vitest'
import { revealDelta } from './reveal'

// A canvas 1024 px wide whose right 448 px are under a panel: x 0-576 is seen.
const visible = { left: 0, top: 72, right: 576, bottom: 696 }

describe('revealDelta', () => {
  it('leaves the view alone when the box is seen', () => {
    expect(
      revealDelta({ minX: 100, minY: 200, maxX: 400, maxY: 300 }, visible),
    ).toEqual({ dx: 0, dy: 0 })
  })

  it('moves a box under the panel to its left, with a margin', () => {
    expect(
      revealDelta({ minX: 500, minY: 200, maxX: 800, maxY: 300 }, visible),
    ).toEqual({ dx: -248, dy: 0 })
  })

  it('moves a box above the top into view', () => {
    expect(
      revealDelta({ minX: 100, minY: 0, maxX: 300, maxY: 100 }, visible),
    ).toEqual({ dx: 0, dy: 96 })
  })

  it('a box wider than what is seen: its left side is shown', () => {
    expect(
      revealDelta({ minX: -200, minY: 200, maxX: 900, maxY: 300 }, visible),
    ).toEqual({ dx: 224, dy: 0 })
  })
})

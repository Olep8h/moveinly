import { describe, expect, it } from 'vitest'
import { flightTarget } from './flightTarget'

const identity = { m: [1, 0, 0, 1, 0, 0] }

describe('flightTarget', () => {
  it('a plan point through a zoomed and panned view, on the page', () => {
    // 1 m = 200 px; the plan origin 300 px left and 120 px down of the canvas's corner.
    expect(
      flightTarget({
        point: { x: 1000, y: 500 },
        viewport: { scale: 0.2, offsetX: -300, offsetY: 120 },
        stageTransform: identity,
        canvasRect: { left: 64, top: 48 },
      }),
    ).toEqual({ x: 64 - 300 + 200, y: 48 + 120 + 100 })
  })

  it("takes the stage's own transform: scale 2 and offset (-300, 120)", () => {
    expect(
      flightTarget({
        point: { x: 1000, y: 500 },
        viewport: { scale: 0.1, offsetX: 0, offsetY: 0 },
        stageTransform: { m: [2, 0, 0, 2, -300, 120] },
        canvasRect: { left: 64, top: 48 },
      }),
    ).toEqual({ x: 64 + 2 * 100 - 300, y: 48 + 2 * 50 + 120 })
  })
})

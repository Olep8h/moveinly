import { describe, expect, it } from 'vitest'
import { topView } from '#/features/viewer3d/cameraPath'
import { FRAME } from '../layout/frame'
import { DRAWING, VIEWS } from '../plan/flat'
import { cameraOnTheWay, dollsHouse } from './cameraMoves'

const frame = { ...FRAME, fov: 45 }

describe('the 3D camera', () => {
  it('starts exactly where the plan was on screen', () => {
    const start = cameraOnTheWay(VIEWS.whole, DRAWING.bounds, frame, 0, 0)
    const top = topView(VIEWS.whole, frame, 45)
    expect(start.position.distanceTo(top.position)).toBeLessThan(1e-6)
  })

  it('ends in front of and above the flat, looking at its middle', () => {
    const end = dollsHouse(DRAWING.bounds, frame)
    expect(end.position.y).toBeGreaterThan(5)
    expect(end.position.z).toBeGreaterThan(end.target.z)
    expect(end.target.y).toBe(0)
  })

  it('never goes under the floor on the way', () => {
    for (let share = 0; share <= 1; share += 0.1) {
      const view = cameraOnTheWay(
        VIEWS.living,
        DRAWING.bounds,
        frame,
        share,
        0.2,
      )
      expect(view.position.y).toBeGreaterThan(1)
    }
  })
})

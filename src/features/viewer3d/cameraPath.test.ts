import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { cameraAt, cubicBezier, topView, withinReach } from './cameraPath'

const FOV = 45

describe('topView (A2)', () => {
  it('looks straight down at the middle of what the canvas shows, from as high as shows as much', () => {
    // 1 px = 10 mm; the canvas shows plan x 0..8000, y 0..6000 mm.
    const view = topView(
      { scale: 0.1, offsetX: 0, offsetY: 0 },
      { width: 800, height: 600 },
      FOV,
    )
    expect(view.target.x).toBeCloseTo(4)
    expect(view.target.y).toBe(0)
    expect(view.target.z).toBeCloseTo(3)
    expect(view.position.x).toBeCloseTo(4)
    // Half of 6 m fills half the vertical field of view.
    expect(view.position.y).toBeCloseTo(
      3 / Math.tan((FOV / 2) * (Math.PI / 180)),
    )
    // Just off the vertical, so the screen's top stays the plan's top.
    expect(view.position.z - view.target.z).toBeGreaterThan(0)
    expect(view.position.z - view.target.z).toBeLessThan(0.01)
  })

  it('follows the pan and the zoom', () => {
    const view = topView(
      { scale: 0.2, offsetX: -400, offsetY: 100 },
      { width: 800, height: 600 },
      FOV,
    )
    // The canvas centre (400, 300) is plan ((400 + 400) / 0.2, (300 - 100) / 0.2) mm.
    expect(view.target.x).toBeCloseTo(4)
    expect(view.target.z).toBeCloseTo(1)
    expect(view.position.y).toBeCloseTo(
      1.5 / Math.tan((FOV / 2) * (Math.PI / 180)),
    )
  })
})

describe('cameraAt', () => {
  const from = {
    target: new Vector3(1, 0, 1),
    position: new Vector3(1, 10, 1.001),
  }
  const to = { target: new Vector3(3, 0, 2), position: new Vector3(3, 6, 6) }

  it('starts at the first view and ends at the second', () => {
    const start = cameraAt(from, to, 0)
    expect(start.target.distanceTo(from.target)).toBeLessThan(1e-9)
    expect(start.position.distanceTo(from.position)).toBeLessThan(1e-6)
    const end = cameraAt(from, to, 1)
    expect(end.target.distanceTo(to.target)).toBeLessThan(1e-9)
    expect(end.position.distanceTo(to.position)).toBeLessThan(1e-6)
  })

  it('swings around what it looks at, never under the floor', () => {
    for (let t = 0; t <= 1; t += 0.1) {
      const { position, target } = cameraAt(from, to, t)
      expect(position.y).toBeGreaterThan(0)
      expect(position.distanceTo(target)).toBeGreaterThan(5)
    }
  })
})

describe('cubicBezier', () => {
  it('is the CSS easing: 0 at 0, 1 at 1, and the curve between', () => {
    const ease = cubicBezier([0.4, 0, 0.2, 1])
    expect(ease(0)).toBe(0)
    expect(ease(1)).toBe(1)
    expect(ease(0.5)).toBeCloseTo(0.774, 2)
    const linear = cubicBezier([0, 0, 1, 1])
    expect(linear(0.3)).toBeCloseTo(0.3, 5)
  })
})

describe('withinReach', () => {
  it('keeps the camera as near and as far as the controls let it, on the same line', () => {
    const view = {
      target: new Vector3(1, 0, 1),
      position: new Vector3(1, 100, 1.001),
    }
    const near = withinReach(view, 1, 30)
    expect(near.position.distanceTo(near.target)).toBeCloseTo(30)
    expect(near.position.x).toBeCloseTo(1)
    const far = withinReach(
      { ...view, position: new Vector3(1, 0.2, 1) },
      1,
      30,
    )
    expect(far.position.distanceTo(far.target)).toBeCloseTo(1)
  })
})

import { describe, expect, it } from 'vitest'
import { LOOK_AHEAD, MAX_LOOK } from './walkCamera'
import { limitsOf } from './walkLimits'

const model = { minDistance: 1, maxDistance: 50, maxPolarAngle: 1.5 }

describe('limitsOf', () => {
  it('keeps the model’s limits outside the walk', () => {
    expect(limitsOf('model', model)).toMatchObject({
      ...model,
      enableZoom: true,
    })
  })

  it('holds the eye in place while walking, the head within 60°', () => {
    expect(limitsOf('walking', model)).toMatchObject({
      minDistance: LOOK_AHEAD,
      maxDistance: LOOK_AHEAD,
      minPolarAngle: Math.PI / 2 - MAX_LOOK,
      maxPolarAngle: Math.PI / 2 + MAX_LOOK,
      enableZoom: false,
      enablePan: false,
      enableDamping: false,
    })
  })

  it('clamps nothing while gliding in or out', () => {
    for (const mode of ['entering', 'leaving'] as const) {
      const limits = limitsOf(mode, model)
      expect(limits.minDistance).toBeLessThan(LOOK_AHEAD)
      expect(limits.maxDistance).toBe(50)
      expect([limits.minPolarAngle, limits.maxPolarAngle]).toEqual([0, Math.PI])
    }
  })
})

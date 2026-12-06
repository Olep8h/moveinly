import { describe, expect, it } from 'vitest'
import { MODEL_FOV, WALK_FOV, fovStep, fovTarget } from './walkFov'

describe('fovTarget', () => {
  it('is wide while going in and walking, the model’s otherwise', () => {
    expect(fovTarget('entering')).toBe(WALK_FOV)
    expect(fovTarget('walking')).toBe(WALK_FOV)
    expect(fovTarget('leaving')).toBe(MODEL_FOV)
    expect(fovTarget('model')).toBe(MODEL_FOV)
    expect(WALK_FOV).toBe(70)
    expect(MODEL_FOV).toBe(45)
  })
})

describe('fovStep', () => {
  it('goes the whole way in the time of a glide in (1.2 s)', () => {
    let fov = MODEL_FOV
    for (let i = 0; i < 12; i++) fov = fovStep(fov, WALK_FOV, 0.1)
    expect(fov).toBeCloseTo(WALK_FOV, 6)
    expect(fovStep(MODEL_FOV, WALK_FOV, 0.6)).toBeCloseTo(57.5, 6)
  })

  it('never passes the target, either way', () => {
    expect(fovStep(69, WALK_FOV, 1)).toBe(WALK_FOV)
    expect(fovStep(46, MODEL_FOV, 1)).toBe(MODEL_FOV)
    expect(fovStep(WALK_FOV, WALK_FOV, 0.1)).toBe(WALK_FOV)
  })
})

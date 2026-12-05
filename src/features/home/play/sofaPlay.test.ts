import { describe, expect, it } from 'vitest'
import { parsePlan } from '#/domain'
import {
  SOFA_START,
  doorPicture,
  moveSofa,
  playPlan,
  sofaVerdict,
  toMm,
  toPx,
} from './sofaPlay'

describe('the sofa on the home page’s plan (H2)', () => {
  it('is a plan the editor would take', () => {
    expect(() => parsePlan(playPlan())).not.toThrow()
  })

  it('starts where it fits', () => {
    expect(sofaVerdict(SOFA_START)).toBe('fits')
  })

  it('does not fit on the coffee table, nor in a wall', () => {
    expect(sofaVerdict({ x: 1300, y: 1600 })).toBe('overlaps')
    expect(sofaVerdict({ x: 2000, y: 200 })).toBe('overlaps')
  })

  it('says when it stands where the door opens', () => {
    expect(sofaVerdict({ x: 2990, y: 2045 })).toBe('blocks-door')
  })

  it('moves by the picture’s pixels, and stays within reach of the room', () => {
    expect(toMm(toPx(SOFA_START))).toEqual(SOFA_START)
    expect(moveSofa(SOFA_START, { x: 8, y: 0 })).toEqual({
      x: SOFA_START.x + 100,
      y: SOFA_START.y,
    })
    const far = moveSofa(SOFA_START, { x: 10_000, y: 10_000 })
    expect(far.x).toBeLessThanOrEqual(4000)
    expect(far.y).toBeLessThanOrEqual(2500)
  })

  it('draws the door the editor’s way: a leaf from a hinge in the bottom wall, into the room', () => {
    const { gap, leaf, arc } = doorPicture()
    expect(gap).toHaveLength(4)
    expect(leaf?.[0].y).toBeCloseTo(220, 0)
    expect(leaf?.[1].y).toBeLessThan(220)
    expect(arc.length).toBeGreaterThan(2)
  })
})

import { describe, expect, it } from 'vitest'
import { gridLinePositions, pickGridSteps, pickScaleBar } from './grid'

describe('pickGridSteps', () => {
  it.each([
    // scale (px per mm), minor step (mm), major step (mm)
    [2, 10, 100],
    [0.5, 50, 100],
    [0.1, 100, 1000],
    [0.05, 500, 1000],
    [0.01, 1000, 10000],
    [0.005, 5000, 10000],
  ])(
    'at scale %s uses %s mm lines with %s mm major lines',
    (scale, minor, major) => {
      expect(pickGridSteps(scale)).toEqual({ minor, major })
    },
  )

  it('keeps minor lines at least 10 px apart', () => {
    for (const scale of [0.005, 0.02, 0.07, 0.3, 1, 2]) {
      expect(pickGridSteps(scale).minor * scale).toBeGreaterThanOrEqual(10)
    }
  })

  it('falls back to the coarsest grid for an unusable scale', () => {
    expect(pickGridSteps(0)).toEqual({ minor: 10000, major: 100000 })
    expect(pickGridSteps(NaN)).toEqual({ minor: 10000, major: 100000 })
  })
})

describe('gridLinePositions', () => {
  it('lists the multiples of the step inside the range, ends included', () => {
    expect(gridLinePositions(-250, 300, 100)).toEqual([
      -200, -100, 0, 100, 200, 300,
    ])
  })

  it('never returns negative zero', () => {
    expect(Object.is(gridLinePositions(-50, 50, 100)[0], 0)).toBe(true)
  })

  it('returns nothing for an empty or invalid range', () => {
    expect(gridLinePositions(10, 90, 100)).toEqual([])
    expect(gridLinePositions(300, -250, 100)).toEqual([])
    expect(gridLinePositions(0, 100, 0)).toEqual([])
  })
})

describe('pickScaleBar', () => {
  it.each([
    // scale, bar length (mm)
    [0.1, 1000],
    [0.2, 500],
    [0.05, 2000],
    [2, 50],
    [0.005, 20000],
  ])('at scale %s shows a %s mm bar', (scale, lengthMm) => {
    const bar = pickScaleBar(scale)
    expect(bar.lengthMm).toBe(lengthMm)
    expect(bar.lengthPx).toBeCloseTo(lengthMm * scale, 9)
  })

  it('never makes the bar longer than 120 px', () => {
    for (const scale of [0.005, 0.013, 0.07, 0.33, 1.7, 2]) {
      expect(pickScaleBar(scale).lengthPx).toBeLessThanOrEqual(120)
    }
  })
})

import { describe, expect, it } from 'vitest'
import { snapToGrid, snapToPoints } from './snap'

describe('snapToGrid', () => {
  it('snaps to the nearest grid node', () => {
    expect(snapToGrid({ x: 1234, y: -1260 }, 50)).toEqual({ x: 1250, y: -1250 })
  })

  it('only rounds when there is no usable step', () => {
    expect(snapToGrid({ x: 10.4, y: 0 }, 0)).toEqual({ x: 10, y: 0 })
    expect(snapToGrid({ x: 10.6, y: 3 }, -50)).toEqual({ x: 11, y: 3 })
    expect(snapToGrid({ x: 10.6, y: 3 }, NaN)).toEqual({ x: 11, y: 3 })
  })

  it('never returns negative zero', () => {
    const snapped = snapToGrid({ x: -10, y: -0.2 }, 50)
    expect(Object.is(snapped.x, 0)).toBe(true)
    expect(Object.is(snapped.y, 0)).toBe(true)
  })

  it('returns integer millimetres for a fractional step', () => {
    expect(snapToGrid({ x: 11, y: 0 }, 2.5)).toEqual({ x: 10, y: 0 })
  })
})

describe('snapToPoints', () => {
  const candidates = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
  ]

  it('picks the nearest candidate', () => {
    expect(snapToPoints({ x: 90, y: 20 }, candidates, 50)).toEqual({
      x: 100,
      y: 0,
    })
  })

  it('returns null when every candidate is too far', () => {
    expect(snapToPoints({ x: 50, y: 50 }, candidates, 20)).toBeNull()
  })

  it('takes a candidate exactly at the tolerance', () => {
    expect(snapToPoints({ x: 0, y: 30 }, candidates, 30)).toEqual({
      x: 0,
      y: 0,
    })
  })

  it('prefers the first candidate on a tie', () => {
    expect(snapToPoints({ x: 50, y: 0 }, candidates, 60)).toEqual({
      x: 0,
      y: 0,
    })
  })

  it('returns null without candidates', () => {
    expect(snapToPoints({ x: 0, y: 0 }, [], 100)).toBeNull()
  })
})

import { describe, expect, it } from 'vitest'
import {
  add,
  cross,
  distance,
  dot,
  length,
  normalize,
  pointsEqual,
  roundPoint,
  scale,
  sub,
} from './vec'

describe('vec', () => {
  it('adds, subtracts and scales', () => {
    expect(add({ x: 1, y: 2 }, { x: 3, y: 4 })).toEqual({ x: 4, y: 6 })
    expect(sub({ x: 1, y: 2 }, { x: 3, y: 5 })).toEqual({ x: -2, y: -3 })
    expect(scale({ x: 1, y: -2 }, 3)).toEqual({ x: 3, y: -6 })
  })

  it('computes dot and cross products', () => {
    expect(dot({ x: 1, y: 2 }, { x: 3, y: 4 })).toBe(11)
    expect(cross({ x: 1, y: 0 }, { x: 0, y: 1 })).toBe(1)
    expect(cross({ x: 0, y: 1 }, { x: 1, y: 0 })).toBe(-1)
  })

  it('computes length and distance', () => {
    expect(length({ x: 3, y: 4 })).toBe(5)
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5)
  })

  it('normalizes, keeping the zero vector as is', () => {
    expect(normalize({ x: 0, y: 5 })).toEqual({ x: 0, y: 1 })
    expect(normalize({ x: 0, y: 0 })).toEqual({ x: 0, y: 0 })
  })

  it('rounds to integer millimetres without negative zero', () => {
    const rounded = roundPoint({ x: -0.4, y: 2.5 })
    expect(rounded).toEqual({ x: 0, y: 3 })
    expect(Object.is(rounded.x, 0)).toBe(true)
  })

  it('compares points with a tolerance', () => {
    expect(pointsEqual({ x: 1, y: 1 }, { x: 1 + 1e-9, y: 1 })).toBe(true)
    expect(pointsEqual({ x: 1, y: 1 }, { x: 1.01, y: 1 })).toBe(false)
    expect(pointsEqual({ x: 1, y: 1 }, { x: 1.4, y: 1 }, 0.5)).toBe(true)
  })
})

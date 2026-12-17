import { describe, expect, it } from 'vitest'
import { meets } from './meets'

const box = (x: number, y: number, width: number, height: number) => [
  { x, y },
  { x: x + width, y },
  { x: x + width, y: y + height },
  { x, y: y + height },
]

describe('meets', () => {
  it('finds outlines over each other, and lets them touch', () => {
    expect(meets(box(0, 0, 4, 2), box(3, 1, 4, 2))).toBe(true)
    expect(meets(box(0, 0, 4, 2), box(4, 0, 4, 2))).toBe(false)
  })

  it('finds a thin line across an outline, slanted or straight', () => {
    const ground = box(0, 0, 4, 2)
    expect(
      meets(ground, [
        { x: 2, y: -1 },
        { x: 2, y: 1 },
      ]),
    ).toBe(true)
    expect(
      meets(ground, [
        { x: -1, y: -1 },
        { x: 5, y: 3 },
      ]),
    ).toBe(true)
    expect(
      meets(ground, [
        { x: 5, y: -1 },
        { x: 5, y: 3 },
      ]),
    ).toBe(false)
    // Its box is over the outline's, the line itself is not.
    expect(
      meets(ground, [
        { x: 3, y: -2 },
        { x: 7, y: 2 },
      ]),
    ).toBe(false)
  })
})

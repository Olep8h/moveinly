import { describe, expect, it } from 'vitest'
import { MARK_RADIUS, letterOf, spreadMarks } from './marks'

describe('spreadMarks', () => {
  it('leaves marks where they are asked for while they do not meet', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 20, y: 0 },
    ]
    expect(spreadMarks(points)).toEqual(points)
  })

  it('moves the lamp aside from the table it stands on', () => {
    const [table, lamp, other] = spreadMarks([
      { x: 5, y: 5 },
      { x: 5, y: 5 },
      { x: 5, y: 5 },
    ])
    const apart = (a: typeof table, b: typeof table) =>
      Math.hypot(a.x - b.x, a.y - b.y)
    expect(table).toEqual({ x: 5, y: 5 })
    expect(apart(table, lamp)).toBeGreaterThanOrEqual(2 * MARK_RADIUS)
    expect(apart(table, other)).toBeGreaterThanOrEqual(2 * MARK_RADIUS)
    expect(apart(lamp, other)).toBeGreaterThanOrEqual(2 * MARK_RADIUS)
  })

  it('keeps clear of what is already there', () => {
    const [moved] = spreadMarks([{ x: 0, y: 0 }], [{ x: 0, y: 1 }])
    expect(moved).not.toEqual({ x: 0, y: 0 })
  })
})

it('letters go on past Z', () => {
  expect([0, 25, 26, 53].map(letterOf)).toEqual(['A', 'Z', 'A2', 'B3'])
})

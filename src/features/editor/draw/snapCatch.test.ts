import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom, createWall } from '#/domain'
import { snapCatch } from './snapCatch'

const plan = {
  ...createEmptyPlan(),
  rooms: [createRectRoom({ x: 0, y: 0, width: 5000, depth: 4000 })],
}
const kind = (
  start: { x: number; y: number } | null,
  point: { x: number; y: number },
) => snapCatch(plan, start, point)?.kind ?? null

describe('what a point being drawn has caught', () => {
  it('names the strongest thing only', () => {
    expect(kind(null, { x: 5000, y: 4000 })).toBe('corner')
    expect(kind(null, { x: 2500, y: 0 })).toBe('middle')
    expect(kind(null, { x: 1300, y: 0 })).toBe('wall')
    expect(kind(null, { x: 2137, y: 1211 })).toBeNull()
  })
  it('says which corner it is in line with', () => {
    expect(snapCatch(plan, null, { x: 7300, y: 4000 })).toEqual({
      kind: 'inline',
      from: { x: 5000, y: 4000 },
    })
  })
  it('tells a straight line, and one square to a slanted wall', () => {
    expect(kind({ x: 1111, y: 1211 }, { x: 2137, y: 1211 })).toBe('straight')
    const slanted = {
      ...createEmptyPlan(),
      walls: [createWall({ a: { x: 0, y: 0 }, b: { x: 3000, y: 4000 } })],
    }
    // From the wall's face (50 mm off its centre line), along its normal (0.8, -0.6).
    const start = { x: 1500 + 40, y: 2000 - 30 }
    const end = { x: start.x + 800, y: start.y - 600 }
    expect(snapCatch(slanted, start, end)?.kind).toBe('square')
  })
  it('does not take the line it started for a corner it is in line with', () => {
    expect(kind({ x: 0, y: 0 }, { x: 0, y: 0 })).toBe('corner')
    expect(kind({ x: 900, y: 777 }, { x: 900, y: 1500 })).toBe('straight')
  })
})

import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom } from '#/domain'
import { wallEndAt } from './wallEnds'

// 100 px is 1 m: the join reaches 8 px (80 mm), the grid step is 100 mm.
const VIEW = { scale: 0.1, offsetX: 0, offsetY: 0 }
const room = createRectRoom({ x: 0, y: 0, width: 6000, depth: 4000 })
const plan = { ...createEmptyPlan(), rooms: [room] }

describe('wallEndAt', () => {
  it('ends on the room side of a wall when the pointer is let go near it or inside it', () => {
    const start = { x: 2000, y: 0 }
    // 60 mm short of the bottom wall: the grid would say 3900, the wall is at 4000.
    expect(
      wallEndAt(plan, VIEW, start, { x: 2000, y: 3900 }, { x: 2010, y: 3940 }),
    ).toEqual({ x: 2000, y: 4000 })
    // Inside the wall, nearer its outer face.
    expect(
      wallEndAt(plan, VIEW, start, { x: 2000, y: 4100 }, { x: 2000, y: 4070 }),
    ).toEqual({ x: 2000, y: 4000 })
  })

  it('can stop a grid step short of a wall', () => {
    expect(
      wallEndAt(
        plan,
        VIEW,
        { x: 2000, y: 0 },
        { x: 2000, y: 3900 },
        { x: 2000, y: 3900 },
      ),
    ).toEqual({ x: 2000, y: 3900 })
  })

  it('starts on the room side of a wall', () => {
    expect(
      wallEndAt(plan, VIEW, null, { x: 2000, y: -100 }, { x: 2003, y: -60 }),
    ).toEqual({ x: 2003, y: 0 })
    expect(
      wallEndAt(plan, VIEW, null, { x: 2000, y: 1000 }, { x: 2003, y: 1040 }),
    ).toEqual({ x: 2000, y: 1000 })
  })

  it('straightens a wall that is nearly square', () => {
    expect(
      wallEndAt(
        plan,
        VIEW,
        { x: 2000, y: 0 },
        { x: 2000, y: 2000 },
        { x: 2030, y: 2010 },
      ),
    ).toEqual({ x: 2000, y: 2000 })
  })
})

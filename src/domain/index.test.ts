import { describe, expect, it } from 'vitest'
import * as domain from '#/domain'

describe('domain public surface', () => {
  it('lets a caller build a room and measure it through the entry point', () => {
    const room = domain.createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
    const plan = domain.parsePlan({
      ...domain.createEmptyPlan(),
      rooms: [room],
    })

    expect(
      domain.formatArea(domain.polygonArea(plan.rooms[0].points), 'en'),
    ).toBe('12.00 m²')
    expect(domain.roomWalls(plan.rooms[0], plan.wallThickness)).toHaveLength(4)
    expect(domain.vec.distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5)
  })
})

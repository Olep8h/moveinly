import { describe, expect, it } from 'vitest'
import {
  createEmptyPlan,
  createItem,
  createOpening,
  createRectRoom,
  openingHostLine,
} from '#/domain'
import type { PlanDocument } from '#/domain'
import { ghostShapes } from './ghostShapes'

const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const sofa = createItem({
  kind: 'sofa',
  name: 'Sofa',
  x: 2000,
  y: 450,
  width: 2000,
  depth: 900,
  height: 800,
  color: '#fbc1b8',
})
const host = {
  kind: 'roomEdge' as const,
  roomId: room.id,
  pointId: room.points[0].id,
}
const line = openingHostLine({ ...createEmptyPlan(), rooms: [room] }, host)
if (!line) throw new Error('no host line')
const plan: PlanDocument = {
  ...createEmptyPlan(),
  rooms: [room],
  openings: [createOpening('door', host, 3150, line)],
  items: [sofa],
}

describe('ghostShapes', () => {
  it('the product moved clear of the door: its outline, nothing marked', () => {
    const shapes = ghostShapes(plan, {
      itemId: sofa.id,
      size: { width: 2400, depth: 900, height: 800 },
    })
    expect(shapes?.clashes).toEqual([])
    const xs = shapes?.outline.map((point) => point.x) ?? []
    expect(Math.min(...xs)).toBe(750)
    expect(Math.max(...xs)).toBe(3150)
  })

  it('a product that fits nowhere: the walls and the door it runs into are marked', () => {
    const shapes = ghostShapes(plan, {
      itemId: sofa.id,
      size: { width: 4100, depth: 900, height: 800 },
    })
    // Two side walls and the door's swing.
    expect(shapes?.clashes).toHaveLength(3)
  })

  it('null for a stand-in that is not on the plan', () => {
    expect(
      ghostShapes(plan, { itemId: 'gone', size: { width: 1, depth: 1 } }),
    ).toBeNull()
  })
})

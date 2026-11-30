import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createItem, createRectRoom } from './factory'
import { placeLimits } from './placeLimits'
import type { PlanDocument } from './schema'

const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const standIn = createItem({
  kind: 'sofa',
  name: 'Sofa',
  x: 2000,
  y: 450,
  width: 4000,
  depth: 900,
  height: 800,
  color: '#fbc1b8',
})
const plan: PlanDocument = {
  ...createEmptyPlan(),
  rooms: [room],
  items: [standIn],
}

describe('placeLimits', () => {
  it("the place's limits for a search: free width and depth, and the room's height", () => {
    expect(placeLimits(plan, standIn.id)).toEqual({
      maxWidth: 4000,
      maxDepth: 3000,
      maxHeight: 2600,
    })
  })

  it('a hanging item has the room above its own bottom', () => {
    const shelf = { ...standIn, elevation: 1000 }
    expect(placeLimits({ ...plan, items: [shelf] }, shelf.id)?.maxHeight).toBe(
      1600,
    )
  })

  it('an item hung at or above the ceiling gives no height limit, never a limit the search refuses', () => {
    const high = { ...standIn, elevation: 2600 }
    const limits = placeLimits({ ...plan, items: [high] }, high.id)
    expect(limits).not.toHaveProperty('maxHeight')
    expect(limits?.maxWidth).toBe(4000)
  })

  it('null for an unknown item', () => {
    expect(placeLimits(plan, 'nothing')).toBeNull()
  })
})

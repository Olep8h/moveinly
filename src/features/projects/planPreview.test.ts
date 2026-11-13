import { describe, expect, it } from 'vitest'
import {
  createEmptyPlan,
  createItem,
  createRectRoom,
  createWall,
} from '#/domain'
import { planPreview } from './planPreview'

describe('planPreview', () => {
  it('is null for a plan with nothing drawn', () => {
    expect(planPreview(createEmptyPlan())).toBeNull()
  })

  it('frames the rooms with their walls, with a margin', () => {
    const plan = {
      ...createEmptyPlan(),
      rooms: [createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })],
    }
    const preview = planPreview(plan, 0.1)
    if (!preview) throw new Error('no preview')
    // Walls reach 150 mm past the room; the margin is a tenth of the larger side (4300).
    expect(preview.viewBox).toEqual({
      x: -580,
      y: -580,
      width: 5160,
      height: 4160,
    })
    expect(preview.rooms).toHaveLength(1)
    expect(preview.rooms[0].floor).toHaveLength(4)
    expect(preview.rooms[0].walls).toHaveLength(4)
  })

  it('includes free walls and furniture, also outside any room', () => {
    const plan = {
      ...createEmptyPlan(),
      walls: [createWall({ a: { x: 0, y: 0 }, b: { x: 1000, y: 0 } })],
      items: [
        createItem({
          kind: 'sofa',
          name: 'Sofa',
          x: 5000,
          y: 2000,
          width: 2000,
          depth: 1000,
          height: 800,
          color: '#fbc1b8',
        }),
      ],
    }
    const preview = planPreview(plan, 0)
    expect(preview?.viewBox).toEqual({
      x: 0,
      y: -50,
      width: 6000,
      height: 2550,
    })
    expect(preview?.walls).toHaveLength(1)
    expect(preview?.items).toEqual([
      expect.objectContaining({ color: '#fbc1b8' }),
    ])
  })
})

import { describe, expect, it } from 'vitest'
import { planBounds } from './bounds'
import {
  createEmptyPlan,
  createItem,
  createRectRoom,
  createStructure,
  createWall,
} from './factory'

describe('planBounds', () => {
  it('is null for an empty plan', () => {
    expect(planBounds(createEmptyPlan())).toBeNull()
  })

  it('covers rooms with their walls', () => {
    const plan = {
      ...createEmptyPlan(),
      rooms: [createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })],
    }
    expect(planBounds(plan)).toEqual({
      minX: -150,
      minY: -150,
      maxX: 4150,
      maxY: 3150,
    })
  })

  it('covers free walls, columns and furniture', () => {
    const plan = {
      ...createEmptyPlan(),
      walls: [createWall({ a: { x: -1000, y: 0 }, b: { x: 0, y: 0 } })],
      structures: [createStructure({ x: 0, y: 5000, width: 400, depth: 400 })],
      items: [
        createItem({
          kind: 'sofa',
          name: 'Sofa',
          x: 9000,
          y: 0,
          width: 2000,
          depth: 1000,
          height: 800,
          color: '#fbc1b8',
        }),
      ],
    }
    expect(planBounds(plan)).toEqual({
      minX: -1000,
      minY: -500,
      maxX: 10000,
      maxY: 5200,
    })
  })
})

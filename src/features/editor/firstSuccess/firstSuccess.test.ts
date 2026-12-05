import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createRectRoom } from '#/domain'
import { firstSuccesses } from './firstSuccess'
import type { PlanDocument, Product } from '#/domain'

const empty = createEmptyPlan()
const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const withRoom: PlanDocument = { ...empty, rooms: [room] }
const product: Product = { id: 'p1', name: 'Sofa', bought: false }
const withProduct: PlanDocument = { ...withRoom, products: [product] }

describe('firstSuccesses (A8)', () => {
  it('is the first room of the project, when the plan had none', () => {
    expect(firstSuccesses(empty, withRoom)).toEqual({ roomId: room.id })
  })

  it('is the first product of the project, when the plan had none', () => {
    expect(firstSuccesses(withRoom, withProduct)).toEqual({ productId: 'p1' })
  })

  it('is nothing for a second room or product, nor when nothing changed', () => {
    const second = createRectRoom({ x: 5000, y: 0, width: 3000, depth: 3000 })
    expect(
      firstSuccesses(withRoom, { ...withRoom, rooms: [room, second] }),
    ).toEqual({})
    expect(
      firstSuccesses(withProduct, {
        ...withProduct,
        products: [product, { id: 'p2', name: 'Bed', bought: false }],
      }),
    ).toEqual({})
    expect(firstSuccesses(withProduct, withProduct)).toEqual({})
  })
})

import { describe, expect, it } from 'vitest'
import { isBlankPlan } from './blank'
import { createEmptyPlan, createRectRoom } from './factory'

const product = {
  id: 'p1',
  name: 'Sofa',
  bought: false,
} as const

describe('a blank plan', () => {
  it('has nothing anyone made on it', () => {
    expect(isBlankPlan(createEmptyPlan())).toBe(true)
  })
  it('is not blank with a product alone, no item using it', () => {
    expect(
      isBlankPlan({ ...createEmptyPlan(), products: [{ ...product }] }),
    ).toBe(false)
  })
  it('is not blank with a room', () => {
    const room = createRectRoom({ x: 0, y: 0, width: 3000, depth: 3000 })
    expect(isBlankPlan({ ...createEmptyPlan(), rooms: [room] })).toBe(false)
  })
  it('is not blank with a plan image, unless the image is left out of the question', () => {
    const plan = {
      ...createEmptyPlan(),
      underlay: {
        imageId: 'i1',
        x: 0,
        y: 0,
        mmPerPixel: 10,
        opacity: 0.5,
        locked: false,
      },
    }
    expect(isBlankPlan(plan)).toBe(false)
    expect(isBlankPlan(plan, { ignoreUnderlay: true })).toBe(true)
  })
})

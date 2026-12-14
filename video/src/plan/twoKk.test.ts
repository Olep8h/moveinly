import { describe, expect, it } from 'vitest'
import {
  collidingItemIds,
  doorBlockingItemIds,
  parsePlan,
  planAreas,
  planScene,
  windowBlockingItemIds,
} from '#/domain'
import { BIG_SOFA_WIDTH, SOFA_ID, twoKk, withBigSofa } from './twoKk'

describe('the 2+kk the videos show', () => {
  it('is a valid plan document', () => {
    const plan = twoKk()
    expect(parsePlan(JSON.parse(JSON.stringify(plan)))).toEqual(plan)
  })

  it('is the same on every call', () => {
    expect(twoKk()).toEqual(twoKk())
  })

  it('has about 51 m² inside and a 6.6 m² loggia', () => {
    const { indoor, outdoor } = planAreas(twoKk())
    expect(indoor / 1e6).toBeCloseTo(51.33, 2)
    expect(outdoor / 1e6).toBeCloseTo(6.6, 2)
  })

  it('has nothing in anything’s way as furnished', () => {
    const plan = twoKk()
    expect([...collidingItemIds(plan)]).toEqual([])
    expect([...doorBlockingItemIds(plan)]).toEqual([])
    expect([...windowBlockingItemIds(plan)]).toEqual([])
  })

  it('blocks the living room door with the too big sofa, and with nothing else', () => {
    const plan = withBigSofa(twoKk())
    const sofa = plan.items.find((item) => item.id === SOFA_ID)
    expect(sofa?.width).toBe(BIG_SOFA_WIDTH)
    expect([...doorBlockingItemIds(plan)]).toEqual([SOFA_ID])
    expect([...collidingItemIds(plan)]).toEqual([])
  })

  it('stands up in 3D', () => {
    const scene = planScene(twoKk())
    expect(scene.walls.length).toBeGreaterThan(10)
    expect(scene.items.length).toBeGreaterThan(20)
    expect(scene.glass.length).toBeGreaterThan(0)
    expect(scene.railings.length).toBeGreaterThan(0)
  })
})

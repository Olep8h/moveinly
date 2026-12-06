import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createItem } from '../plan/factory'
import { itemShadows, SHADOW_SOFTNESS } from './itemShadows'
import type { Item } from '../plan/schema'

const sofa = createItem({
  kind: 'sofa',
  name: 'Sofa',
  x: 1000,
  y: 1000,
  width: 2000,
  depth: 900,
  height: 850,
  color: '#999999',
})
const planOf = (...items: Item[]) => ({ ...createEmptyPlan(), items })

describe('itemShadows', () => {
  it('a piece on the floor casts a soft shadow around its outline', () => {
    const [shadow] = itemShadows(planOf(sofa))
    expect(shadow.outline).toHaveLength(4)
    expect(shadow.strength).toBeGreaterThan(0)
    // The soft edge reaches out from every side.
    for (const point of shadow.outer) {
      const outX = Math.max(0, Math.abs(point.x - 1000) - 1000)
      const outY = Math.max(0, Math.abs(point.y - 1000) - 450)
      expect(Math.min(outX, outY)).toBeCloseTo(SHADOW_SOFTNESS, 6)
    }
  })

  it('a piece on legs casts a lighter one', () => {
    const table = { ...sofa, kind: 'dining-table', clearanceUnder: 700 }
    const [legs] = itemShadows(planOf(table))
    const [solid] = itemShadows(planOf(sofa))
    expect(legs.strength).toBeLessThan(solid.strength)
  })

  it('none for a rug, a thing on the wall or a thing on another', () => {
    const rug = { ...sofa, height: 20 }
    const shelf = { ...sofa, elevation: 1200 }
    const lamp = { ...sofa, id: 'lamp', standsOn: sofa.id, elevation: 850 }
    expect(itemShadows(planOf(rug, shelf))).toEqual([])
    expect(itemShadows(planOf(sofa, lamp))).toHaveLength(1)
  })
})

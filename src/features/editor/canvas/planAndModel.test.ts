import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createItem, planScene, repairPlan } from '#/domain'
import { itemsInDrawOrder } from './roomView'
import type { Item, PlanDocument } from '#/domain'

const make = (
  kind: string,
  name: string,
  size: { width: number; depth: number; height: number },
): Item =>
  createItem({ kind, name, x: 2000, y: 1500, ...size, color: '#e0cdbf' })

const table = make('table', 'Coffee table', {
  width: 1100,
  depth: 600,
  height: 450,
})
const lamp = make('table_lamp', 'Table lamp', {
  width: 250,
  depth: 250,
  height: 450,
})
const rug = make('rug', 'Rug', { width: 2000, depth: 1400, height: 20 })
const plan = (...items: Item[]): PlanDocument => ({
  ...createEmptyPlan(),
  items,
})

describe('the plan and its model agree on what stands on what', () => {
  it('draws the lamp over the table in 2D and raises it onto the table in 3D', () => {
    // As an older plan has it: the lamp was dragged over the table and stayed on the floor.
    const repaired = repairPlan(plan(rug, lamp, table)).plan
    const order = itemsInDrawOrder(repaired.items).map((item) => item.name)
    expect(order).toEqual(['Rug', 'Coffee table', 'Table lamp'])

    const solids = planScene(repaired).items
    const lowestOfLamp = Math.min(
      ...solids
        .filter((solid) =>
          solid.footprint.every((p) => Math.abs(p.x - 2000) <= 130),
        )
        .map((solid) => solid.from),
    )
    expect(lowestOfLamp).toBe(450)
  })
})

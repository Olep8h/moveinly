import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createItem, createRectRoom } from './factory'
import { parsePlan } from './migrations'
import { createProduct } from './products'
import { CURRENT_SCHEMA_VERSION, MAX_PRICE } from './schema'
import type { PlanDocument, Product } from './schema'

const sofa = createProduct({
  name: 'Arlo sofa',
  url: 'https://www.bonami.cz/p/arlo',
})

function planWith(product: Record<string, unknown>): Record<string, unknown> {
  return {
    ...createEmptyPlan(),
    items: [
      {
        ...createItem({
          kind: 'sofa',
          name: 'Sofa',
          x: 0,
          y: 0,
          width: 2000,
          depth: 900,
          height: 800,
          color: '#fbc1b8',
        }),
        productId: product.id,
      },
    ],
    products: [product],
  }
}

describe('plan schema version 7: how a catalogue product looks', () => {
  it('is the current version', () => {
    expect(CURRENT_SCHEMA_VERSION).toBeGreaterThanOrEqual(7)
  })

  it('upgrades a version 6 document by its number alone', () => {
    const current = parsePlan(planWith(sofa))
    const old = { ...current, schemaVersion: 6 }
    expect(parsePlan(old)).toEqual(current)
    // The input is not modified.
    expect(old.schemaVersion).toBe(6)
  })

  it('keeps a product without a palette or materials as it was', () => {
    const plan = parsePlan(planWith(sofa))
    expect(plan.products[0]).toEqual(sofa)
    expect(plan.products[0]).not.toHaveProperty('palette')
    expect(plan.products[0]).not.toHaveProperty('materials')
  })

  it("holds a product's palette and materials", () => {
    const tagged: Product = {
      ...sofa,
      palette: 'warm',
      materials: ['fabric', 'light-wood'],
    }
    const plan: PlanDocument = parsePlan(planWith(tagged))
    expect(plan.products[0]).toEqual(tagged)
  })

  it('refuses a palette or material it does not know, an empty list and a repeated material', () => {
    for (const looks of [
      { palette: 'pink' },
      { materials: ['velvet'] },
      { materials: [] },
      { materials: ['metal', 'metal'] },
    ])
      expect(() => parsePlan(planWith({ ...sofa, ...looks }))).toThrow()
  })

  it('refuses a document newer than the app', () => {
    expect(() =>
      parsePlan({
        ...planWith(sofa),
        schemaVersion: CURRENT_SCHEMA_VERSION + 1,
      }),
    ).toThrow(/newer/)
  })
})

describe("plan schema version 7: a room's budget", () => {
  const room = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
  const withBudget = (budget: unknown): Record<string, unknown> => ({
    ...createEmptyPlan(),
    rooms: [{ ...room, budget }],
  })

  it('holds a budget in minor units with its currency', () => {
    const plan = parsePlan(withBudget({ amount: 3_000_000, currency: 'CZK' }))
    expect(plan.rooms[0].budget).toEqual({ amount: 3_000_000, currency: 'CZK' })
  })

  it('refuses a zero, a fraction, an amount over MAX_PRICE and a lower-case currency', () => {
    for (const budget of [
      { amount: 0, currency: 'CZK' },
      { amount: 100.5, currency: 'CZK' },
      { amount: MAX_PRICE + 1, currency: 'CZK' },
      { amount: 100, currency: 'czk' },
      { amount: 100 },
      { amount: 100, currency: 'CZK', note: 'extra' },
    ])
      expect(() => parsePlan(withBudget(budget))).toThrow()
  })

  it('accepts MAX_PRICE itself', () => {
    expect(
      parsePlan(withBudget({ amount: MAX_PRICE, currency: 'EUR' })).rooms[0]
        .budget,
    ).toEqual({ amount: MAX_PRICE, currency: 'EUR' })
  })

  it('opens a version 6 document with no budget on its rooms', () => {
    const old = { ...createEmptyPlan(), rooms: [room], schemaVersion: 6 }
    const plan = parsePlan(old)
    expect(plan.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
    expect(plan.rooms[0]).not.toHaveProperty('budget')
  })
})

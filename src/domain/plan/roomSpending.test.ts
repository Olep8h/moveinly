import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createItem, createRectRoom } from './factory'
import { createProduct } from './products'
import { roomSpending } from './roomSpending'
import type { Item, PlanDocument, Product } from './schema'

const living = createRectRoom({ x: 0, y: 0, width: 4000, depth: 3000 })
const bedroom = createRectRoom({ x: 4100, y: 0, width: 4000, depth: 3000 })

function item(kind: string, x: number, productId?: string): Item {
  return {
    ...createItem({
      kind,
      name: kind,
      x,
      y: 1500,
      width: 500,
      depth: 500,
      height: 800,
      color: '#fbc1b8',
    }),
    ...(productId === undefined ? {} : { productId }),
  }
}

function product(name: string, fields: Partial<Product> = {}): Product {
  return { ...createProduct({ name }), ...fields }
}

function planOf(items: Item[], products: Product[]): PlanDocument {
  return {
    ...createEmptyPlan(),
    wallThickness: 100,
    rooms: [living, bedroom],
    items,
    products,
  }
}

describe('roomSpending', () => {
  it('counts a product shared by two items twice', () => {
    const chair = product('Chair', { price: 199_000, currency: 'CZK' })
    const plan = planOf(
      [item('chair', 1000, chair.id), item('chair', 2000, chair.id)],
      [chair],
    )
    expect(roomSpending(plan, living.id).totals).toEqual([
      { currency: 'CZK', chosen: 398_000, bought: 0, toBuy: 398_000 },
    ])
  })

  it('adds a bought product to chosen and bought, and leaves it out of what is to buy', () => {
    const sofa = product('Sofa', {
      price: 1_299_000,
      currency: 'CZK',
      bought: true,
    })
    const lamp = product('Lamp', { price: 99_000, currency: 'CZK' })
    const plan = planOf(
      [item('sofa', 1000, sofa.id), item('floor_lamp', 3000, lamp.id)],
      [sofa, lamp],
    )
    expect(roomSpending(plan, living.id).totals).toEqual([
      {
        currency: 'CZK',
        chosen: 1_398_000,
        bought: 1_299_000,
        toBuy: 99_000,
      },
    ])
  })

  it('keeps one line per currency, sorted by code, never one sum', () => {
    const rug = product('Rug', { price: 4_900, currency: 'EUR' })
    const table = product('Table', { price: 500_000, currency: 'CZK' })
    const plan = planOf(
      [item('rug', 1000, rug.id), item('table', 2000, table.id)],
      [rug, table],
    )
    expect(roomSpending(plan, living.id).totals).toEqual([
      { currency: 'CZK', chosen: 500_000, bought: 0, toBuy: 500_000 },
      { currency: 'EUR', chosen: 4_900, bought: 0, toBuy: 4_900 },
    ])
  })

  it('lists items without a product and items whose product has no price', () => {
    const noPrice = product('Shelf')
    const bare = item('chair', 1000)
    const shelf = item('shelf', 2000, noPrice.id)
    const plan = planOf([bare, shelf], [noPrice])
    expect(roomSpending(plan, living.id)).toEqual({
      totals: [],
      withoutProduct: [bare.id],
      withoutPrice: [shelf.id],
    })
  })

  it('does not count a product on an item in another room', () => {
    const bed = product('Bed', { price: 900_000, currency: 'CZK' })
    const plan = planOf([item('bed', 6000, bed.id)], [bed])
    expect(roomSpending(plan, living.id)).toEqual({
      totals: [],
      withoutProduct: [],
      withoutPrice: [],
    })
    expect(roomSpending(plan, bedroom.id).totals).toHaveLength(1)
  })

  it('gives nothing for an unknown room', () => {
    const plan = planOf([item('chair', 1000)], [])
    expect(roomSpending(plan, 'nope')).toEqual({
      totals: [],
      withoutProduct: [],
      withoutPrice: [],
    })
  })
})

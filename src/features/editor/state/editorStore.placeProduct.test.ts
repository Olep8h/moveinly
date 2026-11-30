import { describe, expect, it } from 'vitest'
import {
  MAX_PRODUCTS,
  createEmptyPlan,
  createRectRoom,
  parsePlan,
} from '#/domain'
import { createEditorStore } from './editorStore'
import type { PlanDocument } from '#/domain'
import type { ProductInput } from './types'

const room = createRectRoom({ x: 0, y: 0, width: 5000, depth: 4000 })

const NORA: ProductInput = {
  name: 'Nora bed',
  url: 'https://www.bonami.cz/p/nora',
  store: 'Bonami',
  price: 2249000,
  currency: 'CZK',
  width: 1700,
  depth: 2150,
  height: 1000,
}

function setup(plan: PlanDocument = { ...createEmptyPlan(), rooms: [room] }) {
  const store = createEditorStore({ plan })
  store.getState().setCanvasSize({ width: 1024, height: 768 })
  return store
}

describe('putting a catalogue product on the plan', () => {
  it('adds an item of its kind at its size with the product linked, in one step', () => {
    const store = setup()
    const before = store.getState().plan
    const itemId = store.getState().placeCatalogueProduct(NORA, 'bed')
    expect(itemId).not.toBeNull()
    const { plan, selection } = store.getState()
    const item = plan.items.find((entry) => entry.id === itemId)
    expect(item).toMatchObject({
      kind: 'bed',
      width: 1700,
      depth: 2150,
      height: 1000,
      sizeFromProduct: true,
    })
    const product = plan.products.find((entry) => entry.id === item?.productId)
    expect(product).toMatchObject({
      name: 'Nora bed',
      url: 'https://www.bonami.cz/p/nora',
      price: 2249000,
    })
    expect(selection).toEqual({ kind: 'item', id: itemId })

    store.getState().undo()
    expect(store.getState().plan).toEqual(before)
    expect(store.getState().canUndo).toBe(false)
  })

  it("keeps the stand-in's own side for a side the shop does not state", () => {
    const store = setup()
    const itemId = store
      .getState()
      .placeCatalogueProduct({ ...NORA, depth: undefined }, 'bed')
    const item = store.getState().plan.items.find((e) => e.id === itemId)
    expect(item?.width).toBe(1700)
    expect(item?.depth).toBeGreaterThan(0)
    expect(item?.productId).toBeDefined()
  })

  it('refuses a kind the furniture list does not have, and changes nothing', () => {
    const store = setup()
    const before = store.getState().plan
    expect(store.getState().placeCatalogueProduct(NORA, 'spaceship')).toBeNull()
    expect(store.getState().plan).toBe(before)
  })

  it('with no room for another product: nothing half done', () => {
    const products = Array.from({ length: MAX_PRODUCTS }, (_, at) => ({
      id: `p${at}`,
      name: `Product ${at}`,
    }))
    const store = setup({ ...createEmptyPlan(), rooms: [room], products })
    const before = store.getState().plan
    expect(store.getState().placeCatalogueProduct(NORA, 'bed')).toBeNull()
    expect(store.getState().plan).toBe(before)
    expect(store.getState().canUndo).toBe(false)
    expect(store.getState().notice).toBe('product-not-placed')
  })

  it('a product the plan cannot hold: nothing half done, and it says so', () => {
    const store = setup()
    const before = store.getState().plan
    // A price the plan cannot hold (not a whole number) fails the product's schema.
    expect(
      store.getState().placeCatalogueProduct({ ...NORA, price: 1.5 }, 'bed'),
    ).toBeNull()
    expect(store.getState().plan).toEqual(before)
    expect(store.getState().notice).toBe('product-not-placed')
  })
})

describe('a product whose sizes the stand-in cannot simply take', () => {
  const cases: Array<[string, string, Partial<ProductInput>]> = [
    [
      'a coffee table lower than what fits under the template',
      'coffee_table',
      { width: 900, depth: 500, height: 380 },
    ],
    [
      'a bar stool lower than its seat',
      'bar_stool',
      { width: 350, depth: 350, height: 650 },
    ],
    [
      'a corner sofa narrower than its cut',
      'sofa_corner',
      { width: 1500, depth: 1600, height: 800 },
    ],
    [
      "a kids' desk lower than its clearance",
      'kids_desk',
      { width: 900, depth: 500, height: 520 },
    ],
  ]
  it.each(cases)(
    '%s: a plan parsePlan accepts, at the size, undone in one step',
    (_, kind, sizes) => {
      const store = setup()
      const before = store.getState().plan
      const itemId = store
        .getState()
        .placeCatalogueProduct({ ...NORA, ...sizes }, kind)
      expect(itemId).not.toBeNull()
      const { plan } = store.getState()
      expect(() => parsePlan(plan)).not.toThrow()
      const item = plan.items.find((entry) => entry.id === itemId)
      expect(item).toMatchObject({ kind, ...sizes, sizeFromProduct: true })
      store.getState().undo()
      expect(store.getState().plan).toEqual(before)
      expect(store.getState().canUndo).toBe(false)
    },
  )
})

it("keeps the stand-in's own side for a side larger than an item may be", () => {
  const store = setup()
  const itemId = store
    .getState()
    .placeCatalogueProduct({ ...NORA, width: 20_000 }, 'bed')
  const item = store.getState().plan.items.find((e) => e.id === itemId)
  expect(item?.width).toBeLessThanOrEqual(10_000)
  expect(item?.depth).toBe(2150)
  expect(() => parsePlan(store.getState().plan)).not.toThrow()
})

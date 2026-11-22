import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createItem } from './factory'
import {
  heldSides,
  settleProductSizes,
  sidesFromProduct,
  withSizeFromProduct,
  withSwappedProductSides,
} from './productSizes'
import { createProduct } from './products'
import type { Item, PlanDocument, Product } from './schema'

const wardrobe = createProduct({
  name: 'PAX',
  width: 1500,
  depth: 600,
  height: 2360,
})
const make = (change: Partial<Item> = {}): Item => ({
  ...createItem({
    kind: 'wardrobe',
    name: 'Wardrobe',
    x: 2000,
    y: 1000,
    width: 1000,
    depth: 580,
    height: 2000,
    color: '#ffffff',
  }),
  productId: wardrobe.id,
  ...change,
})
const plan = (
  items: Item[],
  products: Product[] = [wardrobe],
): PlanDocument => ({
  ...createEmptyPlan(),
  items,
  products,
})
const sizeOf = ({ width, depth, height }: Item) => ({ width, depth, height })

describe('sidesFromProduct', () => {
  it('gives the sides the product states', () => {
    const item = make()
    expect(sidesFromProduct(plan([item]), item)).toEqual({
      width: 1500,
      depth: 600,
      height: 2360,
    })
    const flat = createProduct({ name: 'Rug', width: 2000, depth: 1400 })
    const rug = make({ productId: flat.id })
    expect(sidesFromProduct(plan([rug], [flat]), rug)).toEqual({
      width: 2000,
      depth: 1400,
    })
  })

  it('gives nothing without a product, and leaves out a side an item cannot have', () => {
    const loose = make()
    delete loose.productId
    expect(sidesFromProduct(plan([loose]), loose)).toEqual({})
    // Thinner than an item can be, wider than one can be.
    const odd = createProduct({
      name: 'Odd',
      width: 5,
      depth: 20_000,
      height: 900,
    })
    const item = make({ productId: odd.id })
    expect(sidesFromProduct(plan([item], [odd]), item)).toEqual({ height: 900 })
    // Taller than the room: still the product's height. The plan shows that it does not fit.
    const tall = createProduct({ name: 'Tall', height: 2700 })
    const high = make({ productId: tall.id, elevation: 500 })
    expect(sidesFromProduct(plan([high], [tall]), high)).toEqual({
      height: 2700,
    })
  })
})

describe('the size of an item that follows its product', () => {
  it('takes the sides of the product when it is switched on, and keeps them when switched off', () => {
    const item = make()
    const on = withSizeFromProduct(plan([item]), item.id, true)
    expect(on?.items[0]).toMatchObject({
      width: 1500,
      depth: 600,
      height: 2360,
      sizeFromProduct: true,
    })
    expect(heldSides(on ?? plan([]), on?.items[0] ?? item)).toEqual([
      'width',
      'depth',
      'height',
    ])
    const off = withSizeFromProduct(on ?? plan([]), item.id, false)
    expect(off?.items[0]).not.toHaveProperty('sizeFromProduct')
    expect(sizeOf(off?.items[0] ?? item)).toEqual({
      width: 1500,
      depth: 600,
      height: 2360,
    })
    expect(heldSides(off ?? plan([]), off?.items[0] ?? item)).toEqual([])
  })

  it('cannot be switched on without a product that states a size', () => {
    const loose = make()
    delete loose.productId
    expect(withSizeFromProduct(plan([loose]), loose.id, true)).toBeNull()
    const bare = createProduct({ name: 'Bare' })
    const item = make({ productId: bare.id })
    expect(withSizeFromProduct(plan([item], [bare]), item.id, true)).toBeNull()
    expect(withSizeFromProduct(plan([item]), 'gone', true)).toBeNull()
  })

  it('takes two sides of three and leaves the third to the item', () => {
    const flat = createProduct({ name: 'Rug', width: 2000, depth: 1400 })
    const item = make({ productId: flat.id })
    const on = withSizeFromProduct(plan([item], [flat]), item.id, true)
    expect(sizeOf(on?.items[0] ?? item)).toEqual({
      width: 2000,
      depth: 1400,
      height: 2000,
    })
    expect(heldSides(on ?? plan([]), on?.items[0] ?? item)).toEqual([
      'width',
      'depth',
    ])
  })

  it('keeps the cut of a corner piece in proportion', () => {
    const corner = make({
      shape: { kind: 'l', cutWidth: 500, cutDepth: 290, cutSide: 'left' },
    })
    const on = withSizeFromProduct(plan([corner]), corner.id, true)
    expect(on?.items[0].shape).toEqual({
      kind: 'l',
      cutWidth: 750,
      cutDepth: 300,
      cutSide: 'left',
    })
  })
})

describe('settleProductSizes', () => {
  it('brings every item that follows a product to the size of the product', () => {
    const first = make({ sizeFromProduct: true })
    const second = make({ sizeFromProduct: true })
    const free = make()
    const settled = settleProductSizes(plan([first, second, free]))
    expect(settled.items.map(sizeOf)).toEqual([
      { width: 1500, depth: 600, height: 2360 },
      { width: 1500, depth: 600, height: 2360 },
      { width: 1000, depth: 580, height: 2000 },
    ])
    // Settled already: the very same plan.
    expect(settleProductSizes(settled)).toBe(settled)
  })

  it('leaves a locked item as it is: it takes the size when it is unlocked', () => {
    const held = make({ sizeFromProduct: true, locked: true })
    const settled = settleProductSizes(plan([held]))
    expect(settled.items[0]).toBe(held)
    const { locked: _lock, ...free } = held
    expect(sizeOf(settleProductSizes(plan([free])).items[0])).toEqual({
      width: 1500,
      depth: 600,
      height: 2360,
    })
  })

  it('stops following a product that is gone or has lost its size', () => {
    const item = make({ sizeFromProduct: true })
    const gone = settleProductSizes(plan([item], []))
    expect(gone.items[0]).not.toHaveProperty('sizeFromProduct')
    const bare = { id: wardrobe.id, name: 'PAX' }
    const lost = settleProductSizes(plan([item], [bare]))
    expect(lost.items[0]).not.toHaveProperty('sizeFromProduct')
    expect(sizeOf(lost.items[0])).toEqual({
      width: 1000,
      depth: 580,
      height: 2000,
    })
  })
})

describe('withSwappedProductSides', () => {
  it('swaps the width and depth of a product, and of the items that follow it', () => {
    const item = make({ sizeFromProduct: true })
    const swapped = withSwappedProductSides(
      settleProductSizes(plan([item])),
      wardrobe.id,
    )
    expect(swapped?.products[0]).toMatchObject({ width: 600, depth: 1500 })
    expect(sizeOf(swapped?.items[0] ?? item)).toEqual({
      width: 600,
      depth: 1500,
      height: 2360,
    })
  })

  it('moves a single known side to the other, and has nothing to do without either', () => {
    const narrow = createProduct({ name: 'Shelf', width: 800 })
    const swapped = withSwappedProductSides(plan([], [narrow]), narrow.id)
    expect(swapped?.products[0]).toEqual({
      id: narrow.id,
      name: 'Shelf',
      depth: 800,
    })
    const bare = createProduct({ name: 'Bare' })
    expect(withSwappedProductSides(plan([], [bare]), bare.id)).toBeNull()
    expect(withSwappedProductSides(plan([]), 'gone')).toBeNull()
  })
})

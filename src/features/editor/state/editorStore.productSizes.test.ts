import { describe, expect, it } from 'vitest'
import { parsePlan } from '#/domain'
import { createEditorStore } from './editorStore'

const SOFA = {
  kind: 'sofa',
  name: 'Sofa',
  width: 2200,
  depth: 950,
  height: 850,
  color: '#fbc1b8',
}
const TABLE = {
  kind: 'table',
  name: 'Table',
  width: 1200,
  depth: 800,
  height: 750,
  color: '#ffffff',
}
const LAMP = {
  kind: 'table_lamp',
  name: 'Lamp',
  width: 300,
  depth: 300,
  height: 400,
  color: '#ffffff',
}
const KIVIK = { name: 'KIVIK sofa', width: 2280, depth: 950, height: 830 }

function setup(
  product: {
    name: string
    width?: number
    depth?: number
    height?: number
  } = KIVIK,
) {
  const store = createEditorStore()
  const get = () => store.getState()
  get().setCanvasSize({ width: 800, height: 600 })
  const itemId = get().addItem(SOFA, { x: 2000, y: 1500 })
  const productId = get().addProduct(product, itemId)
  if (productId === null) throw new Error('no product')
  const item = (id = itemId) => {
    const found = get().plan.items.find((entry) => entry.id === id)
    if (!found) throw new Error('no item')
    return found
  }
  const sizeOf = (id = itemId) => {
    const { width, depth, height } = item(id)
    return { width, depth, height }
  }
  return { get, itemId, productId, item, sizeOf }
}

describe('an item with the size of its product', () => {
  it('takes the size when switched on, in one step that can be undone', () => {
    const { get, itemId, item, sizeOf } = setup()
    expect(get().setItemSizeFromProduct(itemId, true)).toBe(true)
    expect(sizeOf()).toEqual({ width: 2280, depth: 950, height: 830 })
    expect(item().sizeFromProduct).toBe(true)
    expect(() => parsePlan(get().plan)).not.toThrow()
    get().undo()
    expect(sizeOf()).toEqual({ width: 2200, depth: 950, height: 850 })
    expect(item()).not.toHaveProperty('sizeFromProduct')
    get().redo()
    // Switched off, the item keeps the size and can be changed again.
    expect(get().setItemSizeFromProduct(itemId, false)).toBe(true)
    expect(sizeOf()).toEqual({ width: 2280, depth: 950, height: 830 })
    expect(get().setItemSize(itemId, { width: 2000 })).toBe(true)
  })

  it('cannot be switched on for a product without a size, or for a locked item', () => {
    const { get, itemId, item } = setup({ name: 'Bare' })
    expect(get().setItemSizeFromProduct(itemId, true)).toBe(false)
    expect(item()).not.toHaveProperty('sizeFromProduct')
    const sized = setup()
    sized.get().setLocked({ kind: 'item', id: sized.itemId }, true)
    expect(sized.get().setItemSizeFromProduct(sized.itemId, true)).toBe(false)
    expect(sized.sizeOf().width).toBe(2200)
    expect(sized.get().notice).toBe('locked')
  })

  it('does not let the sides the product holds be changed on the item', () => {
    const { get, itemId, sizeOf } = setup({
      name: 'Rug',
      width: 2000,
      depth: 1400,
    })
    get().setItemSizeFromProduct(itemId, true)
    expect(get().setItemSize(itemId, { width: 1800 })).toBe(false)
    expect(get().notice).toBe('size-from-product')
    expect(
      get().setItemFootprint(itemId, {
        x: 2000,
        y: 1500,
        width: 1800,
        depth: 1400,
      }),
    ).toBe(false)
    expect(sizeOf()).toEqual({ width: 2000, depth: 1400, height: 850 })
    // The product says nothing of the height: that stays the item's own.
    expect(get().setItemSize(itemId, { height: 20 })).toBe(true)
    expect(sizeOf().height).toBe(20)
    // Moving and turning are not sizes.
    get().moveItem(itemId, { x: 100, y: 0 })
    get().rotateItem(itemId, 90)
    expect(get().plan.items[0]).toMatchObject({ x: 2100, rotation: 90 })
  })

  it('follows the product when its size is changed, every item that has the link on', () => {
    const { get, itemId, productId, sizeOf } = setup()
    const second = get().duplicateItem(itemId)
    const third = get().addItem(SOFA, { x: 2000, y: 4000 })
    get().setItemProduct(third, productId)
    get().setItemSizeFromProduct(itemId, true)
    get().setItemSizeFromProduct(second ?? '', true)
    expect(get().updateProduct(productId, { width: 2500, height: 900 })).toBe(
      true,
    )
    expect(sizeOf()).toEqual({ width: 2500, depth: 950, height: 900 })
    expect(sizeOf(second ?? '')).toEqual({
      width: 2500,
      depth: 950,
      height: 900,
    })
    expect(sizeOf(third)).toEqual({ width: 2200, depth: 950, height: 850 })
    expect(get().notice).toBe('product-size-applied')
    // One step back: the product and the items together.
    get().undo()
    expect(sizeOf()).toEqual({ width: 2280, depth: 950, height: 830 })
    expect(get().plan.products[0].width).toBe(2280)
    // A change of price is not a change of size: nothing is said.
    get().updateProduct(productId, { price: 100, currency: 'EUR' })
    expect(get().notice).toBeNull()
  })

  it('swaps the width and depth of the product, and the item turns with it', () => {
    const { get, itemId, productId, sizeOf } = setup()
    get().setItemSizeFromProduct(itemId, true)
    expect(get().swapProductSides(productId)).toBe(true)
    expect(get().plan.products[0]).toMatchObject({ width: 950, depth: 2280 })
    expect(sizeOf()).toEqual({ width: 950, depth: 2280, height: 830 })
    get().undo()
    expect(sizeOf()).toEqual({ width: 2280, depth: 950, height: 830 })
    expect(get().swapProductSides('gone')).toBe(false)
  })

  it('ends the link when the product is unlinked, deleted or loses its size', () => {
    const unlinked = setup()
    unlinked.get().setItemSizeFromProduct(unlinked.itemId, true)
    unlinked.get().setItemProduct(unlinked.itemId, null)
    expect(unlinked.item()).not.toHaveProperty('sizeFromProduct')
    expect(unlinked.sizeOf().width).toBe(2280)

    const deleted = setup()
    deleted.get().setItemSizeFromProduct(deleted.itemId, true)
    deleted.get().deleteProduct(deleted.productId)
    expect(deleted.item()).not.toHaveProperty('sizeFromProduct')

    const bare = setup()
    bare.get().setItemSizeFromProduct(bare.itemId, true)
    bare.get().updateProduct(bare.productId, {
      width: undefined,
      depth: undefined,
      height: undefined,
    })
    expect(bare.item()).not.toHaveProperty('sizeFromProduct')
    expect(bare.get().setItemSize(bare.itemId, { width: 2000 })).toBe(true)
  })

  it('takes the size of another product when the item is given one', () => {
    const { get, itemId, sizeOf } = setup()
    get().setItemSizeFromProduct(itemId, true)
    const other = get().addProduct({ name: 'Other', width: 1800, depth: 900 })
    get().setItemProduct(itemId, other)
    expect(sizeOf()).toEqual({ width: 1800, depth: 900, height: 830 })
  })

  it('what stands on the item follows its new height', () => {
    const store = createEditorStore()
    const get = () => store.getState()
    get().setCanvasSize({ width: 800, height: 600 })
    const table = get().addItem(TABLE, { x: 2000, y: 1500 })
    const lamp = get().addItem(LAMP, { x: 2000, y: 1500 })
    const product = get().addProduct({ name: 'Desk', height: 720 }, table)
    get().setItemSizeFromProduct(table, true)
    const lampNow = () => get().plan.items.find((entry) => entry.id === lamp)
    expect(lampNow()?.elevation).toBe(720)
    get().updateProduct(product ?? '', { height: 900 })
    expect(lampNow()?.elevation).toBe(900)
  })

  it('a locked item does not stand in the way of a change to its product', () => {
    const { get, itemId, productId, sizeOf } = setup()
    const second = get().duplicateItem(itemId)
    get().setItemSizeFromProduct(itemId, true)
    get().setItemSizeFromProduct(second ?? '', true)
    get().setLocked({ kind: 'item', id: itemId }, true)
    // Saved: the name, the price and the size. The locked item keeps the size it has.
    expect(
      get().updateProduct(productId, { name: 'KIVIK 3', width: 2500 }),
    ).toBe(true)
    expect(get().plan.products[0]).toMatchObject({
      name: 'KIVIK 3',
      width: 2500,
    })
    expect(sizeOf().width).toBe(2280)
    expect(sizeOf(second ?? '').width).toBe(2500)
    expect(get().swapProductSides(productId)).toBe(true)
    expect(sizeOf()).toMatchObject({ width: 2280, depth: 950 })
    get().swapProductSides(productId)
    // Unlocked, it takes the size of its product.
    get().setLocked({ kind: 'item', id: itemId }, false)
    expect(sizeOf().width).toBe(2500)
    get().setLocked({ kind: 'item', id: itemId }, true)
    get().updateProduct(productId, { width: 2600 })
    get().select({ kind: 'item', id: itemId })
    get().toggleSelectionLock()
    expect(sizeOf().width).toBe(2600)
    // Its product can be deleted too: the item stays as it is.
    get().setLocked({ kind: 'item', id: itemId }, true)
    get().deleteProduct(productId)
    expect(get().plan.products).toEqual([])
    expect(sizeOf().width).toBe(2600)
  })

  it('takes a height the room is too low for, so that the plan shows it does not fit', () => {
    const { get, itemId, sizeOf } = setup({ name: 'Tall', height: 2700 })
    expect(get().plan.ceilingHeight).toBeLessThan(2700)
    expect(get().setItemSizeFromProduct(itemId, true)).toBe(true)
    expect(sizeOf().height).toBe(2700)
  })
})

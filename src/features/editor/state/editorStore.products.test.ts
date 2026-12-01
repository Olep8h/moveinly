import { describe, expect, it } from 'vitest'
import { parsePlan, shoppingList } from '#/domain'
import { createEditorStore } from './editorStore'

const SOFA = {
  kind: 'sofa',
  name: 'Sofa',
  width: 2200,
  depth: 950,
  height: 850,
  color: '#fbc1b8',
}
const KIVIK = {
  name: 'KIVIK sofa',
  url: 'https://shop.example/kivik',
  store: 'shop.example',
  price: 1299900,
  currency: 'CZK',
}

function setup() {
  const store = createEditorStore()
  store.getState().setCanvasSize({ width: 800, height: 600 })
  const itemId = store.getState().addItem(SOFA)
  const get = () => store.getState()
  const item = (id = itemId) => {
    const found = get().plan.items.find((entry) => entry.id === id)
    if (!found) throw new Error('no item')
    return found
  }
  return { store, itemId, get, item }
}

describe('products', () => {
  it('adds a product for an item and links the two', () => {
    const { get, item, itemId } = setup()
    const id = get().addProduct(KIVIK, itemId)
    expect(id).not.toBeNull()
    expect(get().plan.products).toEqual([{ ...KIVIK, id }])
    expect(item().productId).toBe(id)
    expect(() => parsePlan(get().plan)).not.toThrow()
    // One step back takes both away.
    get().undo()
    expect(get().plan.products).toEqual([])
    expect(item().productId).toBeUndefined()
  })

  it('adds a product on its own, for something that is not on the plan', () => {
    const { get } = setup()
    const id = get().addProduct({ name: 'Light bulbs' })
    expect(shoppingList(get().plan)).toMatchObject([
      { product: { id, name: 'Light bulbs' }, quantity: 1, itemIds: [] },
    ])
  })

  it('refuses a product the plan could not hold', () => {
    const { get, itemId } = setup()
    expect(get().addProduct({ name: '' })).toBeNull()
    expect(
      get().addProduct({ name: 'Sofa', url: 'javascript:alert(1)' }),
    ).toBeNull()
    expect(get().addProduct({ name: 'Sofa', price: 100 })).toBeNull()
    expect(get().addProduct(KIVIK, 'no-such-item')).toBeNull()
    expect(get().plan.products).toEqual([])
    const id = get().addProduct(KIVIK, itemId)
    if (id === null) throw new Error('not added')
    expect(get().updateProduct(id, { price: -5 })).toBe(false)
    expect(get().updateProduct(id, { name: ' ' })).toBe(false)
    expect(get().updateProduct('nothing', { name: 'x' })).toBe(false)
    expect(get().plan.products[0]).toEqual({ ...KIVIK, id })
  })

  it('changes a product, and clears a field given as undefined', () => {
    const { get, itemId } = setup()
    const id = get().addProduct(KIVIK, itemId)
    if (id === null) throw new Error('not added')
    expect(
      get().updateProduct(id, { name: '  KIVIK 3-seat  ', price: 999900 }),
    ).toBe(true)
    expect(get().plan.products[0]).toMatchObject({
      name: 'KIVIK 3-seat',
      price: 999900,
    })
    expect(
      get().updateProduct(id, {
        price: undefined,
        currency: undefined,
        note: 'Ask about delivery',
      }),
    ).toBe(true)
    expect(get().plan.products[0]).toEqual({
      id,
      name: 'KIVIK 3-seat',
      url: KIVIK.url,
      store: KIVIK.store,
      note: 'Ask about delivery',
    })
    get().setProductBought(id, true)
    expect(get().plan.products[0].bought).toBe(true)
    get().setProductBought(id, false)
    expect(get().plan.products[0]).not.toHaveProperty('bought')
  })

  it("keeps a catalogue product's palette and materials while its address stays", () => {
    const { get, itemId } = setup()
    const id = get().addProduct(
      { ...KIVIK, palette: 'warm', materials: ['fabric'] },
      itemId,
    )
    if (id === null) throw new Error('not added')
    // The product form sends every field it shows, the address among them.
    get().updateProduct(id, { url: KIVIK.url, name: 'KIVIK 3-seat' })
    expect(get().plan.products[0]).toMatchObject({
      palette: 'warm',
      materials: ['fabric'],
    })
    // Another address is another product: what the catalogue said goes.
    get().updateProduct(id, { url: 'https://shop.example/other' })
    expect(get().plan.products[0]).not.toHaveProperty('palette')
    expect(get().plan.products[0]).not.toHaveProperty('materials')
    expect(get().plan.products[0].name).toBe('KIVIK 3-seat')
  })

  it('links several items to one product and unlinks them', () => {
    const { get, item, itemId } = setup()
    const second = get().addItem(SOFA)
    const id = get().addProduct(KIVIK, itemId)
    if (id === null) throw new Error('not added')
    expect(get().setItemProduct(second, id)).toBe(true)
    expect(shoppingList(get().plan)[0].quantity).toBe(2)
    // A copy of an item is the same product once more.
    const third = get().duplicateItem(itemId)
    expect(item(third ?? '').productId).toBe(id)
    expect(shoppingList(get().plan)[0].quantity).toBe(3)

    expect(get().setItemProduct(second, null)).toBe(true)
    expect(item(second)).not.toHaveProperty('productId')
    expect(get().setItemProduct(second, 'nothing')).toBe(false)
    expect(get().setItemProduct('nothing', id)).toBe(false)
  })

  it('deleting a product unlinks its items; deleting an item keeps the product', () => {
    const { get, item, itemId } = setup()
    const id = get().addProduct(KIVIK, itemId)
    if (id === null) throw new Error('not added')
    get().deleteItem(itemId)
    expect(get().plan.products).toHaveLength(1)
    get().undo()
    get().deleteProduct(id)
    expect(get().plan.products).toEqual([])
    expect(item()).not.toHaveProperty('productId')
    expect(() => parsePlan(get().plan)).not.toThrow()
  })

  it('undoes a change to a product on its own, one step at a time', () => {
    const { get, item } = setup()
    get().setItemSize(item().id, { width: 2000 })
    const id = get().addProduct({
      name: 'Light bulbs',
      price: 450,
      currency: 'EUR',
    })
    if (id === null) throw new Error('not added')
    get().setProductBought(id, true)
    get().updateProduct(id, { price: 600 })

    get().undo()
    expect(get().plan.products[0]).toMatchObject({ price: 450, bought: true })
    get().undo()
    expect(get().plan.products[0]).not.toHaveProperty('bought')
    get().undo()
    expect(get().plan.products).toEqual([])
    // The sofa is still as wide as it was made before the product came.
    expect(item().width).toBe(2000)
    get().redo()
    expect(get().plan.products).toHaveLength(1)
  })
})

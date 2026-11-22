import { describe, expect, it } from 'vitest'
import { createEmptyPlan, createItem } from './factory'
import { parsePlan } from './migrations'
import {
  budgetOf,
  createProduct,
  currencyExponent,
  parsePrice,
  shoppingList,
} from './products'
import { CURRENT_SCHEMA_VERSION } from './schema'
import type { PlanDocument, Product } from './schema'

const item = (name: string, productId?: string) => ({
  ...createItem({
    kind: 'sofa',
    name,
    x: 0,
    y: 0,
    width: 2000,
    depth: 900,
    height: 800,
    color: '#fbc1b8',
  }),
  ...(productId ? { productId } : {}),
})
const product = (input: Partial<Product> & { name: string }): Product =>
  createProduct(input)

describe('plan schema version 5: products', () => {
  it('is the current version, and a new plan has no products', () => {
    expect(CURRENT_SCHEMA_VERSION).toBeGreaterThanOrEqual(5)
    expect(createEmptyPlan().products).toEqual([])
  })

  it('gives a version 4 document an empty list of products', () => {
    const { products: _products, ...rest } = createEmptyPlan()
    const old = {
      ...rest,
      schemaVersion: 4,
      // The field was reserved, with nothing to point at.
      items: [{ ...item('Sofa'), productId: 'nothing' }],
    }
    const plan = parsePlan(old)
    expect(plan.schemaVersion).toBe(CURRENT_SCHEMA_VERSION)
    expect(plan.products).toEqual([])
    expect(plan.items[0].productId).toBeUndefined()
    expect(plan.items[0].name).toBe('Sofa')
  })

  it('accepts a product with everything, and one with only a name', () => {
    const full = product({
      name: 'KIVIK sofa',
      url: 'https://www.example.com/p/kivik-123',
      store: 'example.com',
      price: 1299900,
      currency: 'CZK',
      imageUrl: 'https://www.example.com/kivik.jpg',
      width: 2280,
      depth: 950,
      height: 830,
      note: 'Grey cover',
      bought: true,
    })
    const plan = {
      ...createEmptyPlan(),
      products: [full, product({ name: 'Lamp' })],
    }
    expect(parsePlan(plan).products).toHaveLength(2)
  })

  it('refuses what a product cannot be', () => {
    const refuses = (changes: Record<string, unknown>) =>
      expect(() =>
        parsePlan({
          ...createEmptyPlan(),
          products: [{ ...product({ name: 'Sofa' }), ...changes }],
        }),
      ).toThrow()
    refuses({ name: '' })
    refuses({ url: 'javascript:alert(1)' })
    refuses({ url: 'not a link' })
    refuses({ imageUrl: 'data:image/png;base64,AAAA' })
    refuses({ price: 12.5, currency: 'CZK' })
    refuses({ price: -1, currency: 'CZK' })
    // A price is an amount of some money.
    refuses({ price: 100 })
    refuses({ price: 100, currency: 'Kč' })
    refuses({ width: 0 })
    refuses({ surprise: true })
    // An emoji cut in half: the server could not store it.
    refuses({ name: 'Sofa \ud83d' })
    refuses({ note: '\udecb' })
  })

  it('refuses two products with one id, and an item that points at no product', () => {
    const sofa = product({ name: 'Sofa' })
    expect(() =>
      parsePlan({ ...createEmptyPlan(), products: [sofa, sofa] }),
    ).toThrow()
    expect(() =>
      parsePlan({ ...createEmptyPlan(), items: [item('Sofa', 'gone')] }),
    ).toThrow()
    expect(
      parsePlan({
        ...createEmptyPlan(),
        products: [sofa],
        items: [item('Sofa', sofa.id)],
      }).items[0].productId,
    ).toBe(sofa.id)
  })
})

describe('shoppingList', () => {
  const chair = product({ name: 'Chair', price: 99900, currency: 'CZK' })
  const sofa = product({
    name: 'Sofa',
    price: 1500000,
    currency: 'CZK',
    bought: true,
  })
  const lamp = product({ name: 'Lamp', price: 4999, currency: 'EUR' })
  const rug = product({ name: 'Rug' })
  const plan: PlanDocument = {
    ...createEmptyPlan(),
    products: [chair, sofa, lamp, rug],
    items: [
      item('Chair 1', chair.id),
      item('Chair 2', chair.id),
      item('Chair 3', chair.id),
      item('Sofa', sofa.id),
      item('Shelf'),
    ],
  }

  it('counts a product once for every item it is linked to, and once when linked to none', () => {
    const lines = shoppingList(plan)
    expect(
      lines.map((line) => [line.product.name, line.quantity, line.total]),
    ).toEqual([
      ['Chair', 3, 299700],
      ['Sofa', 1, 1500000],
      ['Lamp', 1, 4999],
      ['Rug', 1, null],
    ])
    expect(lines[0].itemIds).toHaveLength(3)
    expect(lines[2].itemIds).toEqual([])
  })

  it('adds up the budget per currency, with what is bought already', () => {
    expect(budgetOf(plan)).toEqual({
      totals: [
        { currency: 'CZK', total: 1799700, bought: 1500000 },
        { currency: 'EUR', total: 4999, bought: 0 },
      ],
      withoutPrice: 1,
    })
    expect(budgetOf(createEmptyPlan())).toEqual({ totals: [], withoutPrice: 0 })
  })
})

describe('prices', () => {
  it('knows how many decimals a currency has', () => {
    expect(currencyExponent('CZK')).toBe(2)
    expect(currencyExponent('EUR')).toBe(2)
    expect(currencyExponent('JPY')).toBe(0)
    // Not a currency: treated like most are.
    expect(currencyExponent('???')).toBe(2)
  })

  it('reads a price as people and shops write it', () => {
    expect(parsePrice('12 999', 'CZK')).toBe(1299900)
    expect(parsePrice('12 999,90 Kč', 'CZK')).toBe(1299990)
    expect(parsePrice('1,299.90', 'USD')).toBe(129990)
    expect(parsePrice('1.299,90', 'EUR')).toBe(129990)
    expect(parsePrice('49.99', 'EUR')).toBe(4999)
    expect(parsePrice('49,9', 'EUR')).toBe(4990)
    expect(parsePrice('1.299', 'CZK')).toBe(129900)
    expect(parsePrice('1,299', 'USD')).toBe(129900)
    expect(parsePrice('€ 15', 'EUR')).toBe(1500)
    expect(parsePrice('1500', 'JPY')).toBe(1500)
    expect(parsePrice('1,500', 'JPY')).toBe(1500)
    expect(parsePrice(1299.9, 'CZK')).toBe(129990)
  })

  it('reads a number written the plain way exactly, however many decimals it has', () => {
    expect(parsePrice('1299.0000', 'CZK')).toBe(129900)
    expect(parsePrice('129.9900', 'EUR')).toBe(12999)
    expect(parsePrice('1299.900', 'EUR')).toBe(129990)
    expect(parsePrice('0.5', 'EUR')).toBe(50)
    // Three digits after a single point are thousands when a person writes them...
    expect(parsePrice('1.299', 'EUR')).toBe(129900)
    // ...but not in a currency that has three decimals.
    expect(parsePrice('1.255', 'KWD')).toBe(1255)
    expect(parsePrice('1.250', 'KWD')).toBe(1250)
  })

  it('rounds to what the currency has, instead of gluing the decimals on', () => {
    expect(parsePrice('1299.50', 'JPY')).toBe(1300)
    expect(parsePrice('1299,4', 'JPY')).toBe(1299)
    expect(parsePrice('19.999', 'JPY')).toBe(19999)
  })

  it('reads the first number of a text, and the dash shops put for "no cents"', () => {
    expect(parsePrice('1 299,- Kč', 'CZK')).toBe(129900)
    expect(parsePrice('99.-', 'EUR')).toBe(9900)
    expect(parsePrice('12.50.', 'EUR')).toBe(1250)
    expect(parsePrice('4.5 EUR (incl. 21 % VAT)', 'EUR')).toBe(450)
    expect(parsePrice('from 1 299 Kč', 'CZK')).toBe(129900)
    expect(parsePrice('1.299.000', 'CZK')).toBe(129900000)
    expect(parsePrice('1 299.5', 'EUR')).toBe(129950)
  })

  it('reads nothing where there is no price', () => {
    for (const text of ['', 'free', '-5', 'NaN'])
      expect(parsePrice(text, 'EUR')).toBeNull()
    expect(parsePrice('99999999999999', 'EUR')).toBeNull()
  })
})

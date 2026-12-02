import { describe, expect, it } from 'vitest'
import {
  budgetOf,
  createEmptyPlan,
  createProduct,
  shoppingList,
} from '#/domain'
import { shoppingButtonText } from './shoppingButton'
import type { Product } from '#/domain'
import type { Locale } from '#/paraglide/runtime'

// Intl writes a no-break space between thousands and before the currency.
const plain = (text: string) => text.replace(/\s/g, ' ')

function textOf(
  products: Array<Partial<Product> & { name: string }>,
  locale: Locale = 'en',
) {
  const plan = {
    ...createEmptyPlan(),
    products: products.map((input) => createProduct(input)),
  }
  const text = shoppingButtonText(shoppingList(plan), budgetOf(plan), locale)
  return {
    visible: plain(text.visible),
    short: plain(text.short),
    name: plain(text.name),
    title: plain(text.title),
  }
}

describe('the shopping button', () => {
  it('shows only the icon while there are no products', () => {
    expect(textOf([])).toEqual({
      visible: '',
      short: '',
      name: 'Shopping list',
      title: 'Open the shopping list (Shift+B)',
    })
  })

  it('shows the sum, and names the button by it', () => {
    expect(textOf([{ name: 'Sofa', price: 6146000, currency: 'CZK' }])).toEqual(
      {
        visible: 'CZK 61,460',
        short: 'CZK 61K',
        name: 'Shopping list CZK 61,460',
        title: 'Open the shopping list (Shift+B). Products: 1 · CZK 61,460',
      },
    )
  })

  it('shows the sum of the currency most products use, and counts the others', () => {
    const text = textOf([
      { name: 'Sofa', price: 6000000, currency: 'CZK' },
      { name: 'Lamp', price: 146000, currency: 'CZK' },
      { name: 'Vase', price: 450, currency: 'EUR' },
    ])
    expect(text.visible).toBe('CZK 61,460 +1')
    expect(text.title).toContain('CZK 61,460')
    expect(text.title).toContain('€4.50')
  })

  it('on a tie, takes the currency first by its code', () => {
    const text = textOf([
      { name: 'Vase', price: 450, currency: 'EUR' },
      { name: 'Sofa', price: 6146000, currency: 'CZK' },
    ])
    expect(text.visible).toBe('CZK 61,460 +1')
  })

  it('counts products while none has a price', () => {
    const text = textOf([{ name: 'Sofa' }, { name: 'Lamp' }])
    expect(text.visible).toBe('Products: 2')
    expect(text.short).toBe('Products: 2')
    expect(text.name).toBe('Shopping list Products: 2')
    expect(text.title).toMatch(/Without a price, not counted: 2$/)
  })

  it('counts what is bought in the sum', () => {
    const text = textOf([
      { name: 'Sofa', price: 6000000, currency: 'CZK', bought: true },
      { name: 'Lamp', price: 146000, currency: 'CZK' },
    ])
    expect(text.visible).toBe('CZK 61,460')
  })

  it('gives a short sum for a narrow header: rounded, without the other currencies', () => {
    const text = textOf(
      [
        { name: 'Pohovka', price: 12599980, currency: 'CZK' },
        { name: 'Lampa', price: 450, currency: 'EUR' },
        { name: 'Stůl', price: 0, currency: 'CZK' },
      ],
      'cs',
    )
    expect(text.visible).toBe('125 999,80 Kč +1')
    expect(text.short).toBe('126 tis. Kč')
  })

  it('speaks Czech', () => {
    expect(
      textOf([{ name: 'Pohovka', price: 6146000, currency: 'CZK' }], 'cs').name,
    ).toMatch(/^Nákupní seznam /)
  })
})

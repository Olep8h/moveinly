import { describe, expect, it } from 'vitest'
import { createProduct } from '#/domain'
import {
  emptyValues,
  inputOf,
  isWebAddress,
  valuesOf,
  sizeNoteOf,
  withLookup,
} from './productForm'

describe('the product form', () => {
  it('turns what is typed into a product', () => {
    const result = inputOf({
      ...emptyValues('CZK'),
      url: ' https://shop.example/sofa ',
      name: '  Sofa ',
      price: '12 999,90',
      store: 'Shop',
      width: '228',
      depth: '95,5',
      note: ' grey ',
    })
    expect(result).toEqual({
      ok: true,
      input: {
        name: 'Sofa',
        url: 'https://shop.example/sofa',
        store: 'Shop',
        price: 1299990,
        currency: 'CZK',
        imageUrl: undefined,
        width: 2280,
        depth: 955,
        height: undefined,
        note: 'grey',
      },
    })
  })

  it('needs only a name, and leaves the currency out when there is no price', () => {
    const result = inputOf(emptyValues('EUR', 'Lamp'))
    expect(result.ok && result.input).toMatchObject({
      name: 'Lamp',
      price: undefined,
      currency: undefined,
    })
  })

  it('names every field it cannot understand', () => {
    expect(
      inputOf({
        ...emptyValues('EUR'),
        url: 'shop.example/sofa',
        price: 'cheap',
        width: '-5',
        height: 'tall',
      }),
    ).toEqual({
      ok: false,
      invalid: ['name', 'url', 'price', 'width', 'height'],
    })
  })

  it('shows a product of the plan as it would be typed', () => {
    const product = createProduct({
      name: 'Sofa',
      url: 'https://shop.example/sofa',
      price: 1299990,
      currency: 'CZK',
      width: 2280,
      depth: 955,
    })
    const values = valuesOf(product, 'EUR')
    expect(values).toMatchObject({
      name: 'Sofa',
      price: '12999.9',
      currency: 'CZK',
      width: '228',
      depth: '95.5',
      height: '',
    })
    // And back again, unchanged.
    const back = inputOf(values)
    expect(back.ok && back.input).toMatchObject({
      price: 1299990,
      currency: 'CZK',
      width: 2280,
      depth: 955,
    })
    expect(valuesOf(createProduct({ name: 'Rug' }), 'EUR').currency).toBe('EUR')
  })

  it('takes what a shop page says, and keeps what it does not say', () => {
    const typed = {
      ...emptyValues('CZK'),
      url: 'https://shop.example/a',
      name: 'my sofa',
      price: '100',
      width: '200',
      note: 'mine',
      imageUrl: 'https://img.example/old.jpg',
    }
    expect(
      withLookup(typed, {
        name: 'KIVIK',
        url: 'https://www.shop.example/kivik',
        store: 'shop.example',
        price: 4999,
        currency: 'EUR',
        depth: 950,
      }),
    ).toEqual({
      url: 'https://www.shop.example/kivik',
      name: 'KIVIK',
      price: '49.99',
      currency: 'EUR',
      store: 'shop.example',
      width: '200',
      depth: '95',
      height: '',
      note: 'mine',
      imageUrl: '',
    })
    // No price on the page: the typed one stays, in its own currency.
    expect(
      withLookup(typed, { name: 'X', url: typed.url, store: 's' }),
    ).toMatchObject({ price: '100', currency: 'CZK' })
  })

  it('knows a web address', () => {
    expect(isWebAddress(' https://shop.example/x ')).toBe(true)
    expect(isWebAddress('shop.example/x')).toBe(false)
    expect(isWebAddress('javascript:alert(1)')).toBe(false)
  })

  it('says where the size of a product was read, and when it was not', () => {
    const found = {
      name: 'Sofa',
      url: 'https://shop.example/sofa',
      store: 'Shop',
    }
    expect(sizeNoteOf(found)).toBe('not-found')
    expect(
      sizeNoteOf({
        ...found,
        width: 2000,
        depth: 900,
        height: 800,
        sizeSource: 'markup',
      }),
    ).toEqual({ source: 'markup', isComplete: true })
    expect(
      sizeNoteOf({ ...found, width: 2000, sizeSource: 'description' }),
    ).toEqual({ source: 'description', isComplete: false })
  })
})

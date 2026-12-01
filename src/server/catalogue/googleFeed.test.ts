import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { feedEntryReader } from './feedEntries'
import { priceFrom, productFromGoogle } from './googleFeed'
import type { FeedEntry } from './types'

function entries(file = 'bonami-cz.xml'): FeedEntry[] {
  const list: FeedEntry[] = []
  const reader = feedEntryReader('entry', (entry) => list.push(entry))
  reader.write(
    readFileSync(new URL(`./fixtures/${file}`, import.meta.url), 'utf8'),
  )
  reader.close()
  return list
}
/** Inside the sale window of the fixture (2026-11-20 to 2026-12-01). */
const NOW = new Date('2026-11-27T10:00:00Z')
const entryOf = (id: string) => {
  const entry = entries().find((item) => item.fields['g:id']?.[0] === id)
  if (!entry) throw new Error(`no ${id}`)
  return entry
}
const byId = (id: string) => productFromGoogle(entryOf(id), NOW)

describe('productFromGoogle', () => {
  it('reads a Bonami sofa', () => {
    expect(byId('1910276')).toEqual({
      shopProductId: '1910276',
      groupId: '842858',
      name: 'Světle hnědá žinylková pohovka 174 cm Lani – Makamii',
      url: expect.stringMatching(/^https:\/\/www\.bonami\.cz\/p\//),
      imageUrl: expect.stringMatching(/^https:\/\//),
      price: 2032500,
      oldPrice: 2649900,
      currency: 'CZK',
      orderable: true,
      deliveryDays: null,
      category:
        'Kategorie > Nábytek > Sedací soupravy a pohovky > Pohovky a gauče',
      description: expect.any(String),
      colour: 'hnědá/světlá',
      materials: ['žinylka'],
      fields: { width: 1740, height: 750 },
      images: expect.any(Array),
      params: [],
    })
  })

  it('extra images: every g:additional_image_link, in order; no parameters', () => {
    const entry = entries('bonami-sk.xml').find(
      (item) => item.fields['g:id']?.[0] === '1944772',
    )
    if (!entry) throw new Error('no 1944772')
    const product = productFromGoogle(entry, NOW)
    expect(product?.images).toHaveLength(10)
    expect(product?.images).toEqual(entry.fields['g:additional_image_link'])
    expect(product?.images[0]).toMatch(/^https:\/\/1\.bonami\.sk\/images\//)
    expect(product?.params).toEqual([])
  })

  it('reads length, decimals and several materials', () => {
    expect(byId('1823058')?.fields).toEqual({
      width: 1000,
      height: 740,
      length: 2200,
    })
    expect(byId('1938528')?.fields.height).toBe(1578)
    expect(byId('1948242')?.materials).toEqual(['kov', 'polstrované'])
  })

  it('prices', () => {
    expect(priceFrom('1299.00 CZK')).toEqual({ price: 129900, currency: 'CZK' })
    expect(priceFrom('1 299,00 CZK')).toEqual({
      price: 129900,
      currency: 'CZK',
    })
    expect(priceFrom('12.5 EUR')).toEqual({ price: 1250, currency: 'EUR' })
    expect(priceFrom('1299 Kč')).toEqual({ price: 129900, currency: 'CZK' })
    expect(priceFrom('1 299,- Kč')).toEqual({ price: 129900, currency: 'CZK' })
    expect(priceFrom('1299 USD')).toBeNull()
    expect(priceFrom('free')).toBeNull()
    // The sale price wins when there is one.
    expect(byId('1910276')?.price).toBe(2032500)
    expect(byId('1560862')?.price).toBe(2879900)
  })

  it('the sale price counts only in its window', () => {
    const entry = entryOf('1910276')
    expect(
      productFromGoogle(entry, new Date('2026-12-05T10:00:00Z'))?.price,
    ).toBe(2649900)
    expect(
      productFromGoogle(entry, new Date('2026-11-10T10:00:00Z'))?.price,
    ).toBe(2649900)
    expect(
      productFromGoogle(
        {
          ...entry,
          fields: { ...entry.fields, 'g:sale_price_effective_date': ['soon'] },
        },
        NOW,
      )?.price,
    ).toBe(2649900)
  })

  it("the shop's price before a sale: only while a lower sale price holds", () => {
    const entry = entryOf('1910276')
    expect(byId('1910276')).toMatchObject({
      price: 2032500,
      oldPrice: 2649900,
    })
    expect(
      productFromGoogle(entry, new Date('2026-12-05T10:00:00Z')),
    ).toMatchObject({ price: 2649900, oldPrice: null })
    // Bonami.sk writes a "sale" price above the price now and then: no old price then.
    const higher = productFromGoogle(
      {
        ...entry,
        fields: {
          ...entry.fields,
          'g:price': ['1099.00 EUR'],
          'g:sale_price': ['1125.00 EUR'],
        },
      },
      NOW,
    )
    expect(higher).toMatchObject({ price: 109900, oldPrice: null })
  })

  it('orderable', () => {
    expect(byId('1585204')?.orderable).toBe(true) // in_stock
    expect(byId('1910276')?.orderable).toBe(true) // preorder
    expect(byId('1823058')?.orderable).toBe(false) // out_of_stock
  })

  it('a variant keeps its group, a product without one has none', () => {
    expect(byId('1910778')?.groupId).toBe('842858')
    expect(byId('1938528')?.groupId).toBeNull()
  })

  it('an entry without a price gives null', () => {
    const [entry] = entries()
    expect(
      productFromGoogle(
        {
          ...entry,
          fields: { ...entry.fields, 'g:price': [], 'g:sale_price': [] },
        },
        NOW,
      ),
    ).toBeNull()
  })
})

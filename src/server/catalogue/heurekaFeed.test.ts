import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { feedEntryReader } from './feedEntries'
import { productFromHeureka } from './heurekaFeed'
import type { FeedEntry } from './types'

const NOW = new Date('2026-11-27T10:00:00Z')

function entries(file = 'nejlevnejsinabytek-cz.xml'): FeedEntry[] {
  const list: FeedEntry[] = []
  const reader = feedEntryReader('SHOPITEM', (entry) => list.push(entry))
  reader.write(
    readFileSync(new URL(`./fixtures/${file}`, import.meta.url), 'utf8'),
  )
  reader.close()
  return list
}
const byId = (id: string) => {
  const entry = entries().find((item) => item.fields.ITEM_ID?.[0] === id)
  if (!entry) throw new Error(`no ${id}`)
  return productFromHeureka(entry, 'CZK', NOW)
}
const item = (
  fields: Record<string, string[]>,
  params: FeedEntry['params'] = [],
): FeedEntry => ({
  fields: {
    ITEM_ID: ['1'],
    PRODUCTNAME: ['Regál'],
    URL: ['https://example.sk/regal'],
    PRICE_VAT: ['99.90'],
    CATEGORYTEXT: ['Heureka.sk | Nábytok'],
    ...fields,
  },
  params,
})

describe('productFromHeureka', () => {
  it('reads a Nejlevnějšínábytek wardrobe with PARAM sizes', () => {
    expect(byId('252347')).toEqual({
      shopProductId: '252347',
      groupId: null,
      name: 'Šatní skříň HARAZIA 280 se zrcadlem, 4 šuplíky a 2 šatními tyčemi, bílý lesk',
      url: 'https://www.nejlevnejsinabytek.cz/satni-skrin-harazia-zrcadlem-bily-lesk-p-252347.html',
      imageUrl: expect.stringMatching(/^https:\/\//),
      price: 2309900,
      oldPrice: null,
      currency: 'CZK',
      orderable: true,
      deliveryDays: 20,
      category:
        'Heureka.cz | Nábytek | Ložnice | Skříně a komody | Šatní skříně',
      description: expect.stringContaining('Rozměry'),
      colour: 'bílá',
      materials: ['lamino'],
      fields: { width: 2800, depth: 560, height: 2050 },
      images: [],
      params: expect.arrayContaining([{ name: 'Barva', value: 'bílá' }]),
    })
  })

  it("JURIEN's parameters, seats among them, as the feed gives them", () => {
    expect(byId('252635')?.params).toContainEqual({
      name: 'Počet osob',
      value: 'pro 6 osob',
    })
  })

  it("Kondela's extra images: one element, addresses split on ';'", () => {
    const [entry] = entries('kondela-cz.xml')
    const product = productFromHeureka(entry, 'CZK', NOW)
    const raw = entry.fields.IMGURL_ALTERNATIVE ?? []
    expect(raw).toHaveLength(1)
    expect(product?.images).toEqual(raw[0].split(';'))
    expect(product?.images.length).toBeGreaterThan(8)
    expect(product?.images.every((url) => /^https:\/\/\S+$/.test(url))).toBe(
      true,
    )
  })

  it("Tvojregal's extra images: repeated elements", () => {
    const entry = entries('tvojregal-sk.xml').find(
      (candidate) => candidate.fields.ITEM_ID?.[0] === '52',
    )
    if (!entry) throw new Error('no 52')
    const product = productFromHeureka(entry, 'EUR', NOW, { bareUnit: 'cm' })
    expect(product?.images).toHaveLength(7)
    expect(product?.images).toEqual(entry.fields.IMGURL_ALTERNATIVE)
  })

  it('takes every material parameter and splits lists', () => {
    expect(byId('245853')?.materials).toEqual([
      'kovové nožky',
      'kombinace látky a ekokůže',
    ])
    expect(byId('246430')?.colour).toBe('černá,modrá')
  })

  it('Slovak parameter names', () => {
    const product = productFromHeureka(
      item({ ITEMGROUP_ID: ['g7'] }, [
        { name: 'Šírka', value: '80 cm' },
        { name: 'Hĺbka', value: '35 cm' },
        { name: 'Výška', value: '180 cm' },
        { name: 'Farba', value: 'biela' },
      ]),
      'EUR',
      NOW,
    )
    expect(product).toMatchObject({
      price: 9990,
      currency: 'EUR',
      groupId: 'g7',
      colour: 'biela',
      fields: { width: 800, depth: 350, height: 1800 },
    })
  })

  it('a price written with ",-"', () => {
    expect(
      productFromHeureka(item({ PRICE_VAT: ['1 299,-'] }), 'CZK', NOW)?.price,
    ).toBe(129900)
  })

  it("the shop's price before a sale (Kondela.sk's ORIGINALPRICE), only when it is higher", () => {
    const old = (original: string | undefined) =>
      productFromHeureka(
        item({
          PRICE_VAT: ['159.000'],
          ...(original === undefined ? {} : { ORIGINALPRICE: [original] }),
        }),
        'EUR',
        NOW,
      )?.oldPrice
    expect(old('198.000')).toBe(19800)
    expect(old('159.000')).toBeNull()
    expect(old('120.000')).toBeNull()
    expect(old('free')).toBeNull()
    expect(old(undefined)).toBeNull()
  })

  it('a price with three decimals, the last a zero (Kondela.sk)', () => {
    const price = (text: string) =>
      productFromHeureka(item({ PRICE_VAT: [text] }), 'EUR', NOW)?.price
    expect(price('79.000')).toBe(7900)
    expect(price('19.900')).toBe(1990)
    // A third decimal that is not a zero is not a price.
    expect(price('19.905')).toBeUndefined()
  })

  it('a bare number is a size in centimetres only for a shop that writes them so (Tvojregal)', () => {
    const entry = item({}, [
      { name: 'Výška', value: '180' },
      { name: 'Šírka', value: '80' },
      { name: 'Hĺbka', value: '30,5' },
    ])
    expect(
      productFromHeureka(entry, 'EUR', NOW, { bareUnit: 'cm' })?.fields,
    ).toEqual({ width: 800, depth: 305, height: 1800 })
    expect(productFromHeureka(entry, 'EUR', NOW)?.fields).toEqual({})
  })

  it('delivery days', () => {
    const days = (value: string) =>
      productFromHeureka(item({ DELIVERY_DATE: [value] }), 'EUR', NOW)
        ?.deliveryDays
    expect(days('0')).toBe(0)
    expect(days('14')).toBe(14)
    expect(days('2026-12-07')).toBe(10)
    expect(productFromHeureka(item({}), 'EUR', NOW)?.deliveryDays).toBeNull()
  })

  it('a product without sizes in parameters has none in its fields', () => {
    expect(byId('252635')?.fields).toEqual({})
  })

  it('an item without a price or an address gives null', () => {
    expect(productFromHeureka(item({ PRICE_VAT: [] }), 'EUR', NOW)).toBeNull()
    expect(productFromHeureka(item({ URL: [] }), 'EUR', NOW)).toBeNull()
  })
})

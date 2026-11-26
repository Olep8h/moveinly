import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CATALOGUE } from '#/features/editor/items/catalogue'
import { feedEntryReader } from './feedEntries'
import { productFromGoogle } from './googleFeed'
import { productFromHeureka } from './heurekaFeed'
import { RULES, kindOf } from './kinds'
import type { FeedEntry, FeedProduct } from './types'

function products(file: string, tag: 'entry' | 'SHOPITEM'): FeedProduct[] {
  const entries: FeedEntry[] = []
  const reader = feedEntryReader(tag, (entry) => entries.push(entry))
  reader.write(
    readFileSync(new URL(`./fixtures/${file}`, import.meta.url), 'utf8'),
  )
  reader.close()
  return entries.flatMap((entry) => {
    const product =
      tag === 'entry'
        ? productFromGoogle(entry, new Date('2026-11-27T10:00:00Z'))
        : productFromHeureka(entry, 'CZK')
    return product ? [product] : []
  })
}
const bonami = new Map(
  products('bonami-cz.xml', 'entry').map((product) => [
    product.shopProductId,
    kindOf('bonami-cz', product.category, product.name),
  ]),
)
const nejlevnejsi = new Map(
  products('nejlevnejsinabytek-cz.xml', 'SHOPITEM').map((product) => [
    product.shopProductId,
    kindOf('nejlevnejsinabytek-cz', product.category, product.name),
  ]),
)

describe('kindOf', () => {
  it('a corner sofa', () => {
    expect(bonami.get('1799030')).toBe('sofa_corner')
    expect(bonami.get('1952072')).toBe('sofa_corner')
    expect(nejlevnejsi.get('252378')).toBe('sofa_corner')
    expect(nejlevnejsi.get('245853')).toBe('sofa_corner')
  })

  it('a U sofa', () => {
    expect(nejlevnejsi.get('245803')).toBe('sofa_u')
  })

  it('a sofa bed', () => {
    expect(bonami.get('1936920')).toBe('sofa_bed')
    expect(bonami.get('1585204')).toBe('sofa_bed')
  })

  it('a plain sofa', () => {
    expect(bonami.get('1910276')).toBe('sofa')
    expect(bonami.get('1560862')).toBe('sofa')
  })

  it('beds, tables, chairs, storage, lights and rugs', () => {
    expect(bonami.get('1629218')).toBe('bed')
    expect(bonami.get('1823058')).toBe('table')
    expect(bonami.get('1952234')).toBe('table_round')
    expect(bonami.get('1932280')).toBe('chair')
    expect(nejlevnejsi.get('246430')).toBe('chair')
    expect(bonami.get('1606324')).toBe('wardrobe')
    expect(nejlevnejsi.get('252347')).toBe('wardrobe')
    expect(nejlevnejsi.get('252285')).toBe('dresser')
    expect(bonami.get('1552204')).toBe('bookshelf')
    expect(bonami.get('1665382')).toBe('shelf')
    expect(bonami.get('1787192')).toBe('tv_stand')
    expect(nejlevnejsi.get('252672')).toBe('tv_stand')
    expect(nejlevnejsi.get('249777')).toBe('nightstand')
    expect(bonami.get('1915180')).toBe('coffee_table')
    expect(bonami.get('1938528')).toBe('pendant_lamp')
    expect(bonami.get('1928344')).toBe('rug')
    expect(bonami.get('1911890')).toBe('pouf')
    expect(nejlevnejsi.get('246531')).toBe('pouf')
    expect(bonami.get('1948242')).toBe('bench')
    expect(nejlevnejsi.get('237057')).toBe('shoe_cabinet')
  })

  it('trusts the name over a category the shop got wrong', () => {
    // A dressing table that the shop lists among beds.
    expect(nejlevnejsi.get('243484')).toBe('desk')
    // A console table among coffee tables is no coffee table.
    expect(nejlevnejsi.get('246292')).toBeNull()
  })

  it('mattresses, decor, kitchens and wall lights give null', () => {
    expect(bonami.get('1439839')).toBeNull()
    expect(nejlevnejsi.get('255212')).toBeNull()
    expect(bonami.get('1900288')).toBeNull()
    expect(bonami.get('1944382')).toBeNull()
    expect(nejlevnejsi.get('252655')).toBeNull()
  })

  it('every kind a rule names is in the editor catalogue', () => {
    const kinds = new Set(CATALOGUE.map((entry) => entry.kind))
    for (const rules of Object.values(RULES))
      for (const rule of rules)
        if (rule.kind !== null) expect(kinds).toContain(rule.kind)
  })
})

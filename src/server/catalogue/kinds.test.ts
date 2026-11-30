import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CATALOGUE_KINDS } from '#/domain'
import { CATALOGUE } from '#/features/editor/items/catalogue'
import { feedEntryReader } from './feedEntries'
import { productFromGoogle } from './googleFeed'
import { productFromHeureka } from './heurekaFeed'
import { RULES, bedKindBySize, kindOf } from './kinds'
import type { FeedEntry, FeedProduct, ShopId } from './types'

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
        : productFromHeureka(entry, 'EUR')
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

/** The kind of every product of a fixture, by its id. */
function kindsOf(shop: ShopId, file: string, tag: 'entry' | 'SHOPITEM') {
  return Object.fromEntries(
    products(file, tag).map((product) => [
      product.shopProductId,
      kindOf(shop, product.category, product.name),
    ]),
  )
}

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

  it('Kondela.cz: the Heureka tree, deeper, with sofas, desks, lamps told by the name', () => {
    expect(kindsOf('kondela-cz', 'kondela-cz.xml', 'SHOPITEM')).toEqual({
      '0000069564': 'sofa',
      '0000150972': 'sofa_bed',
      '0000063776': 'sofa_corner',
      '0000149899': 'sofa_u',
      // "pravá": a corner sofa named by the side of its corner.
      '0000088369': 'sofa_corner',
      '0000030010': 'bed_single', // "…, 90x200, OTO" (review of 2026-11-30)
      '0000062665': 'dresser',
      '0000063570': 'shelf',
      '0000006065': 'bookshelf',
      '0000062671': 'shelf',
      '0000061468': 'wardrobe',
      '0000063771': 'armchair',
      '0000148770': 'pouf',
      '0000006057': 'coffee_table',
      '0000188800': 'rug',
      '0000106303': 'office_chair',
      '0000083724': 'desk',
      '0000303768': 'desk',
      '0000036520': 'table',
      '0000204514': 'chair',
      '0000183948': 'chair',
      '0000062661': 'sideboard',
      // The top of a cabinet, sold on its own.
      '0000086326': null,
      '0000006063': 'shoe_cabinet',
      '0000039930': 'nightstand',
      '0000086329': 'mirror',
      '0000086107': 'tv_stand',
      '0000006046': 'bookshelf',
      '0000175174': 'bar_stool',
      '0000190746': 'table_lamp',
      '0000290212': 'pendant_lamp',
      '0000022180': null,
      '0000108830': null,
      // No category: unpacked or damaged goods, kitchen units.
      '0000030201': null,
    })
  })

  it('Kondela.sk: the same tree in Slovak', () => {
    expect(kindsOf('kondela-sk', 'kondela-sk.xml', 'SHOPITEM')).toEqual({
      '0000088081': 'sofa',
      '0000150972': 'sofa_bed',
      '0000060952': 'sofa_bed',
      '0000063776': 'sofa_corner',
      '0000136594': 'bench',
      '0000190544': 'pouf',
      '0000204514': 'chair',
      '0000211125': 'desk',
      '0000264336': 'desk',
      '0000266175': 'office_chair',
      '0000190939': 'armchair',
      '0000062673': 'shelf',
      '0000006065': 'bookshelf',
      '0000062671': 'shelf',
      '0000190746': 'table_lamp',
      '0000290212': 'pendant_lamp',
      '0000086329': 'mirror',
      '0000188800': 'rug',
      '0000070475': 'office_chair',
      '0000083724': 'desk',
      '0000006046': 'bookshelf',
      '0000061468': 'wardrobe',
      '0000175174': 'bar_stool',
      '0000006057': 'coffee_table',
      '0000063533': 'armchair',
      '0000022180': null,
      '0000108052': null,
    })
  })

  it('Tvojregal: its own tree; shelving for the home, not for shops, pallets or workshops', () => {
    expect(kindsOf('tvojregal-sk', 'tvojregal-sk.xml', 'SHOPITEM')).toEqual({
      '52': 'bookshelf',
      '507_SIV': 'bookshelf',
      '96': 'bookshelf',
      '82': 'bookshelf',
      VRFUV1800703005P0001: 'bookshelf',
      'RBS-4-65_BEZ': 'shoe_cabinet',
      LOCKER_CH_2: 'wardrobe',
      DOCUCAB_CH_1900_900_400: 'wardrobe',
      TERRY_COMBO: 'coffee_table',
      MORRIS_ART: 'desk',
      DANDY: 'table',
      KC464: 'chair',
      COU8187: 'nightstand',
      SZCZYPCE: null,
      GWI0878_PAL: null,
      SCIENNY_4P_133X83X52: null,
      '903_BEZ': null,
    })
  })

  it('Bonami.sk: the Bonami tree in Slovak', () => {
    expect(kindsOf('bonami-sk', 'bonami-sk.xml', 'entry')).toEqual({
      '1910514': 'sofa_corner',
      '1936180': 'sofa_u',
      '1953656': 'sofa_bed',
      '1731380': 'sofa',
      '1929324': 'sofa_corner',
      // One module of a modular sofa.
      '1722262': null,
      '1932568': 'armchair',
      '1471830': 'bed',
      '1629230': 'bed_single',
      '1811778': 'bed',
      '1412403': 'table_round',
      '1916164': 'table',
      '1950954': 'coffee_table',
      '1950966': 'coffee_table',
      '1942068': 'nightstand',
      '1670564': 'desk',
      '1267806': 'desk',
      '1371467': null,
      '1922366': 'chair',
      '1943596': 'bar_stool',
      '1921300': 'office_chair',
      '1930222': 'wardrobe',
      '1605300': 'dresser',
      '1941586': 'dresser',
      '1725854': 'sideboard',
      '1230176': 'bookshelf',
      '1355973': 'bookshelf',
      '1665342': 'shelf',
      '1951814': 'tv_stand',
      '1952578': 'shoe_cabinet',
      '1448584': 'pouf',
      '1731822': 'pouf',
      '1932792': 'bench',
      '926928': 'pendant_lamp',
      '1938944': 'ceiling_lamp',
      '1917044': 'floor_lamp',
      '1921122': 'table_lamp',
      '1944772': null,
      '1531868': 'mirror',
      '1607458': null,
      '1697000': 'rug',
      '1781312': 'rug',
      '1616074': null,
      '1747522': null,
    })
    expect(
      kindOf(
        'bonami-sk',
        'Kategórie > Pre deti > Detské koberce',
        'Detský koberec 100x150 cm',
      ),
    ).toBe('rug')
  })

  it('a side word makes a corner sofa only of a sofa set, not of a daybed or a one-armed sofa', () => {
    const sets = 'Heureka.cz | Nábytek | Obývací pokoj | Sedací soupravy'
    const kind = (name: string) => kindOf('nejlevnejsinabytek-cz', sets, name)
    expect(kind('Sedací souprava, ekokůže šedohnědá, pravá, BUTON P')).toBe(
      'sofa_corner',
    )
    expect(kind('Válenda PAVONIA 1 pravá, červená látka/bílá ekokůže')).toBe(
      'sofa_bed',
    )
    expect(kind('Pohovka BANBURY, levá, béžová/hnědá')).toBe('sofa')
    expect(kind('Rozkládací pohovka RAMNA, levá, černošedé')).toBe('sofa_bed')
  })

  it('a dish drainer a shop put among mirrors is no mirror', () => {
    const mirrors = 'Heureka.cz | Dům a zahrada | Bydlení a doplňky | Zrcadla'
    expect(
      kindOf('kondela-cz', mirrors, 'Odkapávač na nádobí, černá, KOMETA'),
    ).toBeNull()
    expect(kindOf('kondela-cz', mirrors, 'Zrcadlo KC2, samoa king, KORA')).toBe(
      'mirror',
    )
  })

  it('a ready set of a modular sofa with a corner is a corner sofa (Bonami.cz too)', () => {
    expect(
      kindOf(
        'bonami-cz',
        'Kategorie > Nábytek > Sedací soupravy a pohovky > Modulární pohovky > Hotové sestavy modulárních pohovek',
        'Šedá modulární rohová pohovka (levý roh) Rome – Cosmopolitan Design',
      ),
    ).toBe('sofa_corner')
  })

  describe('review of 2026-11-30', () => {
    const HEUREKA_BEDS =
      'Heureka.cz | Nábytek | Ložnice | Postele a futony | Postele'
    const HEUREKA_SOFAS =
      'Heureka.cz | Nábytek | Obývací pokoj | Sedací soupravy'
    const BONAMI_BEDS = 'Kategorie > Nábytek > Postele > Čalouněné postele'
    const BONAMI_KIDS =
      'Kategorie > Pro děti > Dětský nábytek > Dětské postele a postýlky > Dětské postele'

    it('2.1: a single bed among double ones is told by its mattress size or its words', () => {
      const bed = (name: string) =>
        kindOf('nejlevnejsinabytek-cz', HEUREKA_BEDS, name)
      expect(bed('Postel IMOGEN 90x200, masiv buk')).toBe('bed_single')
      expect(bed('Postel CAPREOL, 120x200, masiv borovice/moření olše')).toBe(
        'bed_single',
      )
      expect(
        kindOf(
          'kondela-cz',
          HEUREKA_BEDS,
          'Válenda s úložným prostorem, hnědá/vzor, DANA',
        ),
      ).toBe('bed_single')
      expect(
        kindOf('kondela-cz', HEUREKA_BEDS, 'Jednolůžková postel, bílá, LUCIA'),
      ).toBe('bed_single')
      expect(bed('EULEM čalouněná postel s roštem 160x200 cm, šedá')).toBe(
        'bed',
      )
      expect(bed('Manželská postel MERIDA, dub sonoma')).toBe('bed')
      // No size and no word: the category's kind (sizes may tell later, `bedKindBySize`).
      expect(bed('Postel ALBA, masiv borovice')).toBe('bed')
    })

    it('2.1: a double size wins over a single category, a single size over a double one', () => {
      expect(
        kindOf(
          'bonami-cz',
          BONAMI_KIDS,
          'Béžová dětská postel bez roštu 140x200 cm Cosy – Meise Möbel',
        ),
      ).toBe('bed')
      expect(
        kindOf(
          'bonami-cz',
          BONAMI_BEDS,
          'Šedá čalouněná postel 90x200 cm Tina – Ropez',
        ),
      ).toBe('bed_single')
    })

    it('2.3: an accessory sold among the furniture is left out', () => {
      expect(
        kindOf(
          'kondela-cz',
          HEUREKA_SOFAS,
          'Opěrka hlavy, béžová látka, VERONY',
        ),
      ).toBeNull()
      expect(
        kindOf(
          'kondela-sk',
          'Heureka.sk | Nábytok | Obývacia izba | Sedacie súpravy',
          'Opierka hlavy, béžová látka, VERONY',
        ),
      ).toBeNull()
      expect(
        kindOf(
          'nejlevnejsinabytek-cz',
          HEUREKA_BEDS,
          'Zásuvka pod postel ASAKA, výška 22 cm, masiv borovice',
        ),
      ).toBeNull()
      expect(
        kindOf(
          'nejlevnejsinabytek-cz',
          HEUREKA_BEDS,
          'Zábrana k posteli, masiv borovice/moření olše',
        ),
      ).toBeNull()
      // A product that only has arms or cushions is still the product.
      expect(
        kindOf(
          'bonami-cz',
          'Kategorie > Nábytek > Sedací soupravy a pohovky > Pohovky a gauče',
          'Modrá pohovka s područkami Kave Home Compo',
        ),
      ).toBe('sofa')
    })
  })

  it('2.1: a bed without a size in its name is told by its own width', () => {
    expect(
      bedKindBySize('bed', 'Postel ALBA', { width: 870, depth: 2020 }),
    ).toBe('bed_single')
    expect(
      bedKindBySize('bed', 'Postel ALBA', { width: 1660, depth: 2100 }),
    ).toBe('bed')
    // The name decides when it can; unknown sizes change nothing; other kinds are left alone.
    expect(
      bedKindBySize('bed', 'Manželská postel MERIDA', {
        width: 1000,
        depth: 2000,
      }),
    ).toBe('bed')
    expect(
      bedKindBySize('bed', 'Postel ALBA', { width: null, depth: null }),
    ).toBe('bed')
    expect(bedKindBySize('sofa', 'Pohovka', { width: 900, depth: 900 })).toBe(
      'sofa',
    )
  })

  it('every kind a rule names is in the editor catalogue', () => {
    const kinds = new Set(CATALOGUE.map((entry) => entry.kind))
    for (const rules of Object.values(RULES))
      for (const rule of rules)
        if (rule.kind !== null) expect(kinds).toContain(rule.kind)
  })

  it("the domain's list of catalogue kinds is exactly the kinds the rules give", () => {
    const given = new Set(
      Object.values(RULES).flatMap((rules) =>
        rules.flatMap((rule) => (rule.kind === null ? [] : [rule.kind])),
      ),
    )
    expect([...given].sort()).toEqual([...CATALOGUE_KINDS].sort())
  })
})

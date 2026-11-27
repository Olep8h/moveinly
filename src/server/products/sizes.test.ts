import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  findSizes,
  millimetres,
  sizesFromProperties,
  sizesFromSpecification,
  sizesFromText,
} from './sizes'

const page = (name: string) =>
  readFileSync(new URL(`./fixtures/${name}.html`, import.meta.url), 'utf8')

describe('millimetres', () => {
  it('reads a size with its unit', () => {
    expect(millimetres('83 cm')).toBe(830)
    expect(millimetres('59,8 cm')).toBe(598)
    expect(millimetres('1.2 m')).toBe(1200)
    expect(millimetres('24 in')).toBe(610)
    expect(millimetres({ value: 45, unitCode: 'CMT' })).toBe(450)
    expect(millimetres({ value: '450', unitText: 'mm' })).toBe(450)
  })

  it('has no size without a unit, or for nonsense', () => {
    expect(millimetres('83')).toBeUndefined()
    expect(millimetres({ value: 83 })).toBeUndefined()
    expect(millimetres('0 cm')).toBeUndefined()
    expect(millimetres('99999 m')).toBeUndefined()
    expect(millimetres('74-92 cm')).toBeUndefined()
    expect(millimetres(null)).toBeUndefined()
  })
})

describe('sizesFromProperties', () => {
  it('reads named properties of a product', () => {
    expect(
      sizesFromProperties([
        { '@type': 'PropertyValue', name: 'Šířka', value: '120 cm' },
        {
          '@type': 'PropertyValue',
          name: 'Height',
          value: 200,
          unitCode: 'CMT',
        },
        { '@type': 'PropertyValue', name: 'Hloubka (cm)', value: '58' },
        { '@type': 'PropertyValue', name: 'Výška sedáku', value: '45 cm' },
        { '@type': 'PropertyValue', name: 'Typ', value: 'volně stojící' },
      ]),
    ).toEqual({ width: 1200, height: 2000, depth: 580 })
  })

  it('leaves out a side the properties disagree about', () => {
    expect(
      sizesFromProperties([
        { name: 'Width', value: '120 cm' },
        { name: 'Width', value: '140 cm' },
        { name: 'Depth', value: '60 cm' },
      ]),
    ).toEqual({ depth: 600 })
    expect(sizesFromProperties('nothing')).toEqual({})
  })
})

describe('sizesFromSpecification', () => {
  it('reads a table of characteristics', () => {
    const html = `<table><tr><th>Šířka</th><td>180 cm</td></tr>
      <tr><th>Hloubka</th><td>\n64\n<small class="unit">cm</small></td></tr>
      <tr><th>Výška (cm)</th><td>75</td></tr>
      <tr><th>Výška sedáku</th><td>42 cm</td></tr></table>`
    expect(sizesFromSpecification(html)).toEqual({
      width: 1800,
      depth: 640,
      height: 750,
    })
  })

  it('reads sizes written in one cell, and a list of name and value', () => {
    expect(
      sizesFromSpecification(
        '<td class="value">Šířka: 120 cm, Výška: 200 cm, Hloubka: 58 cm</td>',
      ),
    ).toEqual({ width: 1200, height: 2000, depth: 580 })
    expect(
      sizesFromSpecification(
        '<dl><dt>Width</dt><dd>80&nbsp;cm</dd><dt>Overall height</dt><dd>1.9 m</dd></dl>',
      ),
    ).toEqual({ width: 800, height: 1900 })
    expect(
      sizesFromSpecification(
        '<script>{"dimensions":[{"name":"Šířka","value":"218 cm"},{"name":"Výška nohou","value":"15 cm"}]}</script>',
      ),
    ).toEqual({ width: 2180 })
  })

  it('takes the length of a bed for its depth, and of a shelf for its width', () => {
    expect(
      sizesFromSpecification(
        '<li>Šířka: 160 cm</li><li>Délka: 200 cm</li><li>Výška: 90 cm</li>',
      ),
    ).toEqual({ width: 1600, depth: 2000, height: 900 })
    expect(
      sizesFromSpecification('<li>Length: 80 cm</li><li>Depth: 20 cm</li>'),
    ).toEqual({ width: 800, depth: 200 })
  })

  it('does not take the size of the package for the size of the product', () => {
    expect(
      sizesFromSpecification(
        `<tr><th>Rozměry v nesloženém stavu</th><td>Šířka: 66 cm, Délka: 210 cm, Výška: 25 cm</td></tr>`,
      ),
    ).toEqual({})
    expect(
      sizesFromSpecification(
        `<div class="packaging-title">Balík č. 1</div>\n<ul>\n<li>\nŠířka: 182 cm\n</li>\n<li>\nVýška: 126 cm\n</li>\n</ul>`,
      ),
    ).toEqual({})
    expect(
      sizesFromSpecification(
        '<th><span title="Šířka balení">Šířka balení</span></th><td>63,20 cm</td>',
      ),
    ).toEqual({})
  })

  it('does not take a part of the product for the whole', () => {
    // A sofa bed: the row about where one sleeps is not the size of the sofa.
    expect(
      sizesFromSpecification(
        '<tr><th>Rozměry po složení</th><td>Šířka: 105 cm, Výška: 84 cm, Hloubka: 74 cm</td></tr>' +
          '<tr><th>Plocha na spaní</th><td>Šířka: 74 cm, Délka: 190 cm</td></tr>' +
          // Nor is its size when it is pulled out into a bed.
          '<tr><th>Rozměr po rozložení</th><td>Šířka: 74 cm, Délka: 190 cm, Výška: 44 cm</td></tr>',
      ),
    ).toEqual({ width: 1050, height: 840, depth: 740 })
  })

  it('a length does not stand in for a width the page is unsure about', () => {
    expect(
      sizesFromSpecification(
        '<p>Šířka: 105 cm</p><p>Šířka: 74 cm</p><p>Délka: 190 cm</p><p>Hloubka: 60 cm</p>',
      ),
    ).toEqual({ depth: 600 })
  })

  it('leaves out a side that is given twice with different values, or as a range', () => {
    expect(
      sizesFromSpecification(
        '<p>Šířka: 180 cm</p><p>Šířka: 225 cm</p><p>Výška: 80 cm</p><p>Výška: 80 cm</p>',
      ),
    ).toEqual({ height: 800 })
    expect(sizesFromSpecification('<th>Výška</th><td>74-92 cm</td>')).toEqual(
      {},
    )
    expect(
      sizesFromSpecification(
        '<th>Rozměry (Š x V x H)</th><td>184/250x74-92x108 cm</td>',
      ),
    ).toEqual({})
  })

  it('is not taken in by words in running text, or by other products on the page', () => {
    expect(
      sizesFromSpecification(
        '<p>Změřte si hloubku prostoru. Hloubka pračky by měla být o 3 cm menší.</p>' +
          '<a>LED svíčky (výška 26 cm) Sille</a>',
      ),
    ).toEqual({})
  })
})

describe('sizesFromText', () => {
  it('reads sizes named in a description', () => {
    expect(
      sizesFromText(
        'Pohovka Tori - trojmístná, šířka 218 cm, hloubka 102 cm, hloubka sedáku 60 cm',
      ),
    ).toEqual({ width: 2180, depth: 1020 })
    expect(sizesFromText('Width: 80 cm; height: 1.9 m.')).toEqual({
      width: 800,
      height: 1900,
    })
  })

  it("reads Kondela's and Nejlevnějšínábytek's lines of sizes", () => {
    expect(sizesFromText('Rozměry (ŠxHxV): 95x100x81 cm')).toEqual({
      width: 950,
      depth: 1000,
      height: 810,
    })
    expect(sizesFromText('Rozměry (Š x H x V): 95 x 100 x 81,5 cm')).toEqual({
      width: 950,
      depth: 1000,
      height: 815,
    })
    expect(
      sizesFromText('Rozměry (šxvxh): 280 x 205 x 56 cm Materiál: lamino'),
    ).toEqual({ width: 2800, height: 2050, depth: 560 })
  })

  it('a line of its own is a clause of its own: the line before does not speak for it', () => {
    // Kondela's descriptions: one "label: value" per line.
    expect(
      sizesFromText(
        'Regál ODYN\nMateriál: DTD laminovaná\nRozměry (ŠxHxV): 89x29x179,8 cm\nBarevné provedení: třešeň americká',
      ),
    ).toEqual({ width: 890, depth: 290, height: 1798 })
    expect(
      sizesFromText(
        'Regál ODYN\r\nMateriál: DTD laminovaná\r\nRozmery(ŠxHxV): 89x29x179,8 cm',
      ),
    ).toEqual({ width: 890, depth: 290, height: 1798 })
    // A part's line still speaks of the part.
    expect(sizesFromText('Polštář\nRozměry polštáře: šířka 40 cm')).toEqual({})
    // A label on one line and its value on the next are read together.
    expect(sizesFromText('Šířka:\n90 cm')).toEqual({ width: 900 })
  })

  it('reads three numbers only when the text says which is which', () => {
    expect(sizesFromText('Rozměry (Š x V x H): 120 x 200 x 58 cm')).toEqual({
      width: 1200,
      height: 2000,
      depth: 580,
    })
    expect(sizesFromText('Size 80x40x190 cm (W x D x H)')).toEqual({
      width: 800,
      depth: 400,
      height: 1900,
    })
    expect(sizesFromText('Skříň 117x50x190 cm')).toEqual({})
    expect(sizesFromText('BRIMNES, bílá, 117x190 cm')).toEqual({})
  })

  it('leaves out what the text disagree about', () => {
    expect(
      sizesFromText('šířka 180 cm nebo šířka 200 cm, výška 80 cm'),
    ).toEqual({
      height: 800,
    })
  })
})

describe('findSizes', () => {
  it('says where the sizes came from, the surest source first', () => {
    expect(
      findSizes({
        product: { width: '228 cm', depth: '95 cm', height: '83 cm' },
        html: '<th>Šířka</th><td>1 cm</td>',
        texts: ['šířka 2 cm'],
      }),
    ).toEqual({ width: 2280, depth: 950, height: 830, source: 'markup' })
    // The table gives a side: the description is not asked for the others.
    expect(
      findSizes({
        html: '<th>Šířka</th><td>180 cm</td>',
        texts: ['výška 80 cm'],
      }),
    ).toEqual({ width: 1800, source: 'specification' })
    expect(findSizes({ html: '<p>nic</p>', texts: ['výška 80 cm'] })).toEqual({
      height: 800,
      source: 'description',
    })
    expect(findSizes({ html: '<p>nic</p>', texts: [] })).toBeNull()
  })

  it('does not fill from the description what the table left out', () => {
    expect(
      findSizes({
        html: '<p>Šířka: 180 cm</p><p>Šířka: 225 cm</p><p>Výška: 80 cm</p>',
        texts: ['šířka 180 cm, hloubka 90 cm'],
      }),
    ).toEqual({ height: 800, source: 'specification' })
  })
})

describe('saved pages of shops', () => {
  const read = (name: string, product?: Record<string, unknown>) => {
    const html = page(name)
    const description = /property="og:description" content="([^"]*)"/.exec(html)
    return findSizes({
      product,
      html,
      texts: description ? [description[1]] : [],
    })
  }
  const productOf = (name: string): Record<string, unknown> => {
    const block = /<script type="application\/ld\+json">(.*?)<\/script>/s.exec(
      page(name),
    )
    return block ? (JSON.parse(block[1]) as Record<string, unknown>) : {}
  }

  it('IKEA: the sizes are in the product data', () => {
    expect(read('ikea-kivik', productOf('ikea-kivik'))).toEqual({
      width: 2280,
      depth: 950,
      height: 830,
      source: 'markup',
    })
    expect(read('ikea-brimnes', productOf('ikea-brimnes'))).toEqual({
      width: 1170,
      depth: 500,
      height: 1900,
      source: 'markup',
    })
  })

  it('IKEA without its product data: the table, and never the packages or another product', () => {
    // The page also lists three packages and the measurements of a lamp shown beside the wardrobe.
    expect(read('ikea-brimnes')).toEqual({
      width: 1170,
      depth: 500,
      height: 1900,
      source: 'specification',
    })
    expect(read('ikea-kivik')).toEqual({
      width: 2280,
      depth: 950,
      height: 830,
      source: 'specification',
    })
  })

  it('Datart: the sizes are in the product data', () => {
    expect(read('datart-bosch', productOf('datart-bosch'))).toEqual({
      width: 590,
      depth: 580,
      height: 840,
      source: 'markup',
    })
  })

  it('Bonami: parameters on the page', () => {
    expect(read('bonami-tori', productOf('bonami-tori'))).toEqual({
      width: 2180,
      depth: 1020,
      height: 800,
      source: 'specification',
    })
    expect(read('bonami-matylda', productOf('bonami-matylda'))).toEqual({
      width: 1800,
      depth: 860,
      height: 740,
      source: 'specification',
    })
  })

  it('JYSK: the assembled size, not the size of the box', () => {
    expect(read('jysk-skrin', productOf('jysk-skrin'))).toEqual({
      width: 1200,
      depth: 580,
      height: 2000,
      source: 'specification',
    })
    expect(read('jysk-pohovka', productOf('jysk-pohovka'))).toEqual({
      width: 1050,
      depth: 740,
      height: 840,
      source: 'specification',
    })
  })

  it('Asko: a corner sofa given as ranges stays without sizes', () => {
    expect(read('asko-coti', productOf('asko-coti'))).toBeNull()
  })
})

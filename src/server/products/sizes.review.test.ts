// Cases found by the review of the size reader (2026-11-22): each is a page that used to give
// a wrong size. A side the page is not clear about stays empty.
import { describe, expect, it } from 'vitest'
import { parseProductPage } from './parse'
import {
  findSizes,
  millimetres,
  sizesFromProperties,
  sizesFromSpecification,
  sizesFromText,
} from './sizes'

const rows = (...pairs: Array<[string, string]>) =>
  pairs
    .map(([name, value]) => `<tr><td>${name}</td><td>${value}</td></tr>`)
    .join('')

describe('units', () => {
  it('does not take a closing quote or the word "in" for inches', () => {
    expect(
      sizesFromSpecification(
        '<script>{"params":[{"name":"Šířka","value":"80","unit":"cm"},{"name":"Výška","value":"200","unit":"cm"}]}</script>',
      ),
    ).toEqual({})
    expect(
      sizesFromSpecification(
        '<img alt="Šířka: 80" src="x"><span title="Výška: 200">x</span>',
      ),
    ).toEqual({})
    expect(
      sizesFromSpecification('<meta name="x" content="Šířka: 80, Výška: 200">'),
    ).toEqual({})
    expect(
      sizesFromSpecification(
        '<li>Width: 80 in black</li><li>Height: 2 in 1</li>',
      ),
    ).toEqual({})
    expect(sizesFromSpecification('<li>Width: 24" monitor</li>')).toEqual({})
    expect(sizesFromText('width 80 in black')).toEqual({})
    expect(sizesFromSpecification('<li>Depth: 10 inch</li>')).toEqual({
      depth: 254,
    })
  })

  it('does not read an area, a thousand written in groups, or a size no furniture has', () => {
    expect(sizesFromSpecification('<li>Šířka: 60 m²</li>')).toEqual({})
    expect(
      sizesFromSpecification(
        `<table>${rows(['Šířka (mm)', '1 200'], ['Výška (mm)', '2&nbsp;100'])}</table>`,
      ),
    ).toEqual({})
    expect(
      sizesFromSpecification(
        `<table>${rows(['Breite (mm)', '1.200'])}</table>`,
      ),
    ).toEqual({})
    expect(sizesFromText('šířka 1 200 mm')).toEqual({})
    expect(millimetres('1.200 mm')).toBeUndefined()
    expect(millimetres('5 mm')).toBeUndefined()
    expect(
      millimetres({ value: ['80', '90'], unitCode: 'CMT' }),
    ).toBeUndefined()
    expect(findSizes({ html: '<li>Délka: 50 m</li>', texts: [] })).toBeNull()
  })
})

describe('several values for one side', () => {
  it('leaves out a side given for several variants', () => {
    expect(
      sizesFromSpecification(
        '<table><tr><th>Šířka</th><td>80 cm</td><td>90 cm</td><td>100 cm</td></tr></table>',
      ),
    ).toEqual({})
    expect(
      sizesFromSpecification(
        '<table><tr><th>Šířka (cm)</th><td>80</td><td>90</td></tr></table>',
      ),
    ).toEqual({})
    expect(sizesFromSpecification('<li>Šířka (cm): 80, 90, 100</li>')).toEqual(
      {},
    )
  })

  it('leaves out a side with a second number beside it', () => {
    expect(
      sizesFromSpecification('<li>Výška: 74 cm (max. 92 cm)</li>'),
    ).toEqual({})
    expect(sizesFromSpecification('<li>Výška: 74 cm - 92 cm</li>')).toEqual({})
    expect(sizesFromSpecification('<li>Šířka: 80 +/- 2 cm</li>')).toEqual({})
    expect(sizesFromSpecification('<li>Šířka: 2 x 90 cm</li>')).toEqual({})
    expect(
      sizesFromSpecification(
        '<li>Délka: 160 cm (rozložený 200 cm)</li><li>Šířka: 90 cm</li>',
      ),
    ).toEqual({ width: 900 })
  })

  it('still reads plain values', () => {
    expect(
      sizesFromSpecification('<li>Šířka: 59,8 cm</li><li>Výška: 84,5 cm</li>'),
    ).toEqual({
      width: 598,
      height: 845,
    })
    expect(
      sizesFromSpecification(
        `<table>${rows(['Šířka', '80 cm'], ['Výška:&nbsp;', '200&nbsp;cm'])}</table>`,
      ),
    ).toEqual({ width: 800, height: 2000 })
    // Many words that only look like labels come first: the table is still reached.
    expect(
      sizesFromSpecification(
        `<script>${'{"maxWidth":1,"imgHeight":2}'.repeat(200)}</script><table>${rows(['Šířka', '80 cm'])}</table>`,
      ),
    ).toEqual({ width: 800 })
  })
})

describe('a heading above the rows', () => {
  const list =
    '<ul><li>Šířka: 50 cm</li><li>Výška: 20 cm</li><li>Délka: 210 cm</li></ul>'
  it('does not take the package for the product', () => {
    expect(
      sizesFromSpecification(
        `<table><tr><th colspan="2">Rozměry balení</th></tr>${rows(['Šířka', '100 cm'], ['Výška', '20 cm'], ['Hloubka', '50 cm'])}</table>`,
      ),
    ).toEqual({})
    const far = ['Šířka|100', 'Výška|20', 'Hloubka|50', 'Délka|210']
      .map((row) => {
        const [name, value] = row.split('|')
        return `<div class="specification-row specification-row--striped"><span class="specification-row__name">${name}</span><span class="specification-row__value">${value} cm</span></div>`
      })
      .join('\n')
    expect(sizesFromSpecification(`<h3>Rozměry balení</h3>${far}`)).toEqual({})
    for (const heading of [
      '<h3>Shipping dimensions</h3>',
      '<h4>Box</h4>',
      '<h4>Krabice</h4>',
      '<h4>Přepravní rozměry</h4>',
      '<h3>Verpackung</h3>',
    ])
      expect(sizesFromSpecification(heading + list)).toEqual({})
    expect(
      sizesFromSpecification(
        `<table><tr><th colspan=2>Package dimensions</th></tr>${rows(['Width', '50 cm'])}</table>`,
      ),
    ).toEqual({})
  })

  it('does not take a part for the whole', () => {
    expect(sizesFromSpecification(`<h3>Rozměry matrace</h3>${list}`)).toEqual(
      {},
    )
    for (const heading of ['Plocha na spaní', 'Sedák'])
      expect(
        sizesFromSpecification(
          `<table><tr><th colspan=2>${heading}</th></tr>${rows(['Šířka', '140 cm'], ['Délka', '200 cm'])}</table>`,
        ),
      ).toEqual({})
    expect(
      sizesFromSpecification(
        `<table><tr><th>Kabel</th><td></td></tr>${rows(['Délka', '150 cm'])}</table>`,
      ),
    ).toEqual({})
  })

  it('reads the rows under a heading that is about the product', () => {
    for (const heading of [
      '<h3>Rozměry</h3>',
      '<h2>Technické parametry</h2>',
      '<h3>Product dimensions</h3>',
      '<table><tr><th colspan="2">Rozměry výrobku</th></tr></table>',
    ])
      expect(
        sizesFromSpecification(
          `${heading}<ul><li>Šířka: 50 cm</li><li>Výška: 20 cm</li></ul>`,
        ),
      ).toEqual({
        width: 500,
        height: 200,
      })
  })
})

describe('sizes in a description', () => {
  it('does not read what is said of the package, of a part or of another state', () => {
    for (const text of [
      'Skříň bílá. Rozměry balení: šířka 120 cm, výška 20 cm, hloubka 60 cm.',
      'Rozměry balení (Š x V x H): 125 x 15 x 60 cm',
      'Stolní lampa. Kabel: délka 150 cm.',
      'Křeslo. Sedák: výška 45 cm, šířka 50 cm, hloubka 48 cm.',
      'Postel s roštem. Matrace: šířka 90 cm, délka 200 cm.',
      'Stůl s nastavitelnou výškou, maximální výška 120 cm',
      'Pohovka, nohy výška 12 cm',
      'Rozkládací pohovka: po rozložení šířka 140 cm, délka 200 cm',
    ])
      expect(sizesFromText(text)).toEqual({})
  })

  it('still reads what is said of the product', () => {
    expect(
      sizesFromText(
        'Skříň bílá. Rozměry: šířka 120 cm, výška 200 cm, hloubka 60 cm.',
      ),
    ).toEqual({
      width: 1200,
      height: 2000,
      depth: 600,
    })
    expect(
      sizesFromText(
        'hlučnost 71 dB • V × Š × H: 84,5 × 59,8 × 58,8 cm (hloubka s přesahem 63,2 cm)',
      ),
    ).toEqual({ height: 845, width: 598, depth: 588 })
  })

  it('does not look for sizes in the name of the product', () => {
    const found = parseProductPage(
      '<html><head><title>Kabel prodlužovací délka 5 m</title></head></html>',
      'https://shop.example/x',
    )
    expect(found).not.toHaveProperty('width')
    expect(found).not.toHaveProperty('sizeSource')
  })
})

describe('one source at a time', () => {
  it('keeps the doubt of the product data', () => {
    const twice = [
      { name: 'Šířka', value: '80 cm' },
      { name: 'Šířka', value: '90 cm' },
      { name: 'Výška', value: '200 cm' },
    ]
    expect(sizesFromProperties(twice)).toEqual({ height: 2000 })
    expect(
      findSizes({
        product: { additionalProperty: twice },
        html: '<li>Šířka: 100 cm</li>',
        texts: [],
      }),
    ).toEqual({ height: 2000, source: 'markup' })
  })

  it("takes the product's own field over a property of the same name", () => {
    expect(
      findSizes({
        product: {
          width: '59 cm',
          additionalProperty: [
            { name: 'Šířka výrobku', value: '59.8 cm' },
            { name: 'Hloubka výrobku', value: '58.8 cm' },
          ],
        },
        html: '',
        texts: [],
      }),
    ).toEqual({ width: 590, depth: 588, source: 'markup' })
  })

  it('does not mix what one source says with what another says', () => {
    expect(
      findSizes({
        product: { depth: '200 cm', height: '90 cm' },
        html: '<li>Délka: 200 cm</li>',
        texts: [],
      }),
    ).toEqual({ depth: 2000, height: 900, source: 'markup' })
    expect(
      findSizes({
        product: { height: '90 cm' },
        html: '<h3>Related</h3><li>Šířka: 55 cm</li>',
        texts: ['hloubka 30 cm'],
      }),
    ).toEqual({ height: 900, source: 'markup' })
  })

  it('a side one source is unsure about is not taken from a lesser one', () => {
    expect(
      findSizes({
        html: '<li>Šířka: 80-90 cm</li>',
        texts: ['šířka 85 cm, hloubka 40 cm'],
      }),
    ).toEqual({ depth: 400, source: 'description' })
    // A doubtful length could have been the width or the depth.
    expect(
      findSizes({
        html: '<li>Délka: 160-200 cm</li>',
        texts: ['šířka 85 cm, hloubka 40 cm'],
      }),
    ).toBeNull()
  })
})

describe('a page made to be slow', () => {
  const timed = (run: () => unknown): number => {
    const started = performance.now()
    run()
    return performance.now() - started
  }
  it('is read in little time', () => {
    sizesFromSpecification('<li>Šířka: 80 cm</li>')
    const cases: Array<() => unknown> = [
      () =>
        sizesFromSpecification(`<td>Šířka</td><td>80${' '.repeat(40)}kg</td>`),
      () =>
        sizesFromSpecification(`<td>Šířka${' '.repeat(700)}x</td>`.repeat(300)),
      () =>
        sizesFromSpecification(
          `<td>Šířka${'\n'.repeat(650)}80 cm</td>`.repeat(300),
        ),
      () =>
        sizesFromProperties(
          Array.from({ length: 200 }, () => ({
            name: `Šířka${' '.repeat(74)}x`,
            value: '80 cm',
          })),
        ),
      () => sizesFromSpecification('Šířka'.repeat(400_000)),
      () => sizesFromSpecification('<'.repeat(2_000_000)),
      () =>
        sizesFromSpecification(
          `<h3>${'a '.repeat(700)}</h3><li>Šířka: 80 cm</li>`.repeat(300),
        ),
      () => sizesFromText('šířka '.repeat(1000)),
      () => sizesFromText(`šířka ${'1 x '.repeat(1200)}`),
      () => sizesFromText(`${'a: '.repeat(1500)}šířka 80 cm`),
    ]
    for (const [index, run] of cases.entries())
      // Generous: the test runs beside others on a busy machine, and each case alone takes a
      // few milliseconds. What it guards against never ended.
      expect(timed(run), `case ${index}`).toBeLessThan(1000)
  })
})

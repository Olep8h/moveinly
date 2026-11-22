import { describe, expect, it } from 'vitest'
import { priceComparison } from './compare'

describe('priceComparison', () => {
  it('searches a price comparison site of the language for the product by name', () => {
    expect(priceComparison({ name: 'Bosch WGG244Z5CS' }, 'cs')).toEqual({
      site: 'Heureka',
      url: 'https://www.heureka.cz/?h%5Bfraze%5D=Bosch+WGG244Z5CS',
    })
    expect(priceComparison({ name: 'Bosch WGG244Z5CS' }, 'en')).toEqual({
      site: 'Google Shopping',
      url: 'https://www.google.com/search?tbm=shop&q=Bosch+WGG244Z5CS',
    })
  })

  it('leaves the shop out of the name, and writes awkward characters safely', () => {
    expect(
      priceComparison(
        {
          name: 'Pračka Bosch Serie 6 WGG244Z5CS bílá | Datart',
          store: 'Datart',
        },
        'cs',
      )?.url,
    ).toBe(
      'https://www.heureka.cz/?h%5Bfraze%5D=Pra%C4%8Dka+Bosch+Serie+6+WGG244Z5CS+b%C3%ADl%C3%A1',
    )
    expect(
      priceComparison(
        { name: 'Sofa 3-seat & chaise – IKEA', store: 'IKEA' },
        'en',
      )?.url,
    ).toBe('https://www.google.com/search?tbm=shop&q=Sofa+3-seat+%26+chaise')
    // The shop is often known by its address: "jysk.cz" for a title that ends in "| JYSK".
    expect(
      priceComparison(
        { name: 'Šatní skříň LIMFJORDEN 120×200 | JYSK', store: 'jysk.cz' },
        'en',
      )?.url,
    ).toBe(
      'https://www.google.com/search?tbm=shop&q=%C5%A0atn%C3%AD+sk%C5%99%C3%AD%C5%88+LIMFJORDEN+120%C3%97200',
    )
    // Only the shop's name at the end is taken off, not a word inside.
    expect(
      priceComparison({ name: 'IKEA KIVIK sofa', store: 'IKEA' }, 'en')?.url,
    ).toBe('https://www.google.com/search?tbm=shop&q=IKEA+KIVIK+sofa')
  })

  it('has nothing to search for without a name', () => {
    expect(priceComparison({ name: '  ' }, 'en')).toBeNull()
    expect(priceComparison({ name: ' | Shop', store: 'Shop' }, 'en')).toBeNull()
  })

  it('keeps a very long name to what a search box takes', () => {
    const url = priceComparison({ name: 'word '.repeat(100) }, 'en')?.url ?? ''
    expect(new URL(url).searchParams.get('q')?.length).toBeLessThanOrEqual(120)
    // One long word is cut, not lost.
    const word = priceComparison({ name: 'A'.repeat(300) }, 'en')?.url ?? ''
    expect(new URL(word).searchParams.get('q')).toHaveLength(120)
  })
})

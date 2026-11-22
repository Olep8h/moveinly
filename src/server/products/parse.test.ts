import { describe, expect, it } from 'vitest'
import { parseProductPage } from './parse'

const page = (head: string) =>
  `<!doctype html><html><head>${head}</head><body><h1>Shop</h1></body></html>`
const ld = (data: unknown) =>
  `<script type="application/ld+json">${JSON.stringify(data)}</script>`
const URL_ = 'https://www.shop.example/p/sofa-123?ref=ad'

describe('parseProductPage', () => {
  it('reads a product from JSON-LD', () => {
    const html = page(
      ld({
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: 'KIVIK  3-seat sofa',
        image: [
          'https://img.shop.example/kivik.jpg',
          'https://img.shop.example/2.jpg',
        ],
        brand: { '@type': 'Brand', name: 'Shop' },
        offers: { '@type': 'Offer', price: '12999.90', priceCurrency: 'CZK' },
        width: { '@type': 'QuantitativeValue', value: 228, unitCode: 'CMT' },
        depth: { '@type': 'QuantitativeValue', value: '95', unitText: 'cm' },
        height: '83 cm',
      }),
    )
    expect(parseProductPage(html, URL_)).toEqual({
      name: 'KIVIK 3-seat sofa',
      url: URL_,
      store: 'shop.example',
      imageUrl: 'https://img.shop.example/kivik.jpg',
      price: 1299990,
      currency: 'CZK',
      width: 2280,
      depth: 950,
      height: 830,
      sizeSource: 'markup',
    })
  })

  it('finds the product among other things, in a graph or a list', () => {
    const graph = page(
      ld({ '@type': 'BreadcrumbList', name: 'Crumbs' }) +
        ld({
          '@graph': [
            { '@type': 'WebSite', name: 'Shop' },
            {
              '@type': ['Product', 'Thing'],
              name: 'Chair',
              image: { '@type': 'ImageObject', url: '/img/chair.jpg' },
              offers: [
                { price: 999, priceCurrency: 'eur' },
                { price: 1099, priceCurrency: 'EUR' },
              ],
            },
          ],
        }),
    )
    expect(parseProductPage(graph, URL_)).toMatchObject({
      name: 'Chair',
      imageUrl: 'https://www.shop.example/img/chair.jpg',
      price: 99900,
      currency: 'EUR',
    })
    const list = page(
      ld([
        { '@type': 'Organization' },
        {
          '@type': 'Product',
          name: 'Lamp',
          offers: {
            '@type': 'AggregateOffer',
            lowPrice: 49.5,
            priceCurrency: 'USD',
          },
        },
      ]),
    )
    expect(parseProductPage(list, URL_)).toMatchObject({
      name: 'Lamp',
      price: 4950,
      currency: 'USD',
    })
  })

  it('falls back to OpenGraph tags, whichever way round their attributes are', () => {
    const html = page(`
      <meta property="og:title" content="Oak table &amp; bench &#8211; 160 cm">
      <meta content="https://img.shop.example/table.jpg" property="og:image" />
      <meta property='og:site_name' content='Shop Example'>
      <meta property="product:price:amount" content="7 490,00">
      <meta property="product:price:currency" content="CZK">
    `)
    expect(parseProductPage(html, URL_)).toEqual({
      name: 'Oak table & bench – 160 cm',
      url: URL_,
      store: 'Shop Example',
      imageUrl: 'https://img.shop.example/table.jpg',
      price: 749000,
      currency: 'CZK',
    })
  })

  it('fills what JSON-LD leaves out from the tags, and the name from the title at last', () => {
    const html = page(
      ld({ '@type': 'Product', name: 'Rug' }) +
        '<meta property="og:image" content="//img.shop.example/rug.jpg"><title> Rug | Shop </title>',
    )
    expect(parseProductPage(html, URL_)).toEqual({
      name: 'Rug',
      url: URL_,
      store: 'shop.example',
      imageUrl: 'https://img.shop.example/rug.jpg',
    })
    expect(
      parseProductPage(page('<title> A  page\n title </title>'), URL_),
    ).toEqual({
      name: 'A page title',
      url: URL_,
      store: 'shop.example',
    })
  })

  it('keeps only what is sound', () => {
    const html = page(
      ld({
        '@type': 'Product',
        name: 'x'.repeat(500),
        image: 'javascript:alert(1)',
        offers: { price: 'call us', priceCurrency: 'CZK' },
        width: { value: -5, unitCode: 'CMT' },
        height: { value: 99999999, unitCode: 'MTR' },
        depth: { value: 30, unitCode: 'INH' },
      }),
    )
    const product = parseProductPage(html, URL_)
    expect(product?.name).toHaveLength(200)
    expect(product).not.toHaveProperty('imageUrl')
    expect(product).not.toHaveProperty('price')
    expect(product).not.toHaveProperty('currency')
    expect(product).not.toHaveProperty('width')
    expect(product).not.toHaveProperty('height')
    expect(product?.depth).toBe(762)
  })

  it('survives broken markup and markup as text', () => {
    const html = page(
      '<script type="application/ld+json">{ not json </script>' +
        ld({
          '@type': 'Product',
          name: '<b>Bold</b> <img src=x onerror=alert(1)>sofa',
        }),
    )
    expect(parseProductPage(html, URL_)?.name).toBe('Bold sofa')
    expect(parseProductPage('', URL_)).toBeNull()
    expect(parseProductPage(page('<meta name="x">'), URL_)).toBeNull()
  })

  it('takes http images as https, and none from elsewhere than the web', () => {
    const html = page(
      '<meta property="og:title" content="Sofa"><meta property="og:image" content="http://img.shop.example/a.jpg">',
    )
    expect(parseProductPage(html, URL_)?.imageUrl).toBe(
      'https://img.shop.example/a.jpg',
    )
  })

  it('reads the price to pay from a price specification, not the crossed-out one', () => {
    const html = page(
      ld({
        '@type': 'Product',
        name: 'Sofa',
        offers: {
          '@type': 'Offer',
          priceSpecification: [
            {
              '@type': 'UnitPriceSpecification',
              price: '12990',
              priceCurrency: 'CZK',
              priceType: 'https://schema.org/StrikethroughPrice',
            },
            {
              '@type': 'UnitPriceSpecification',
              price: '9990',
              priceCurrency: 'CZK',
            },
          ],
        },
      }),
    )
    expect(parseProductPage(html, URL_)).toMatchObject({
      price: 999000,
      currency: 'CZK',
    })
  })

  it('finds the product at the end of a very long page, and is not fooled by text about markup', () => {
    const filler = `<p>${'x'.repeat(1_200_000)}</p><p>we use application/ld+json here</p>`
    const html = `<html><head><title>Shop</title></head><body>${filler}${ld({ '@type': 'Product', name: 'Late sofa' })}</body></html>`
    expect(parseProductPage(html, URL_)?.name).toBe('Late sofa')
  })

  it('reads a plain number in the markup exactly, whatever its decimals', () => {
    const offer = (price: unknown, priceCurrency: string) =>
      parseProductPage(
        page(
          ld({
            '@type': 'Product',
            name: 'Sofa',
            offers: { price, priceCurrency },
          }),
        ),
        URL_,
      )
    expect(offer('1299.0000', 'CZK')).toMatchObject({ price: 129900 })
    expect(offer('129.9900', 'EUR')).toMatchObject({ price: 12999 })
    expect(offer('1.250', 'EUR')).toMatchObject({ price: 125 })
    expect(offer(1299.5, 'JPY')).toMatchObject({ price: 1300 })
  })

  it('does not cut a name through the middle of an emoji', () => {
    const name = `${'x'.repeat(199)}🛋️ sofa`
    const read = parseProductPage(
      page(ld({ '@type': 'Product', name })),
      URL_,
    )?.name
    expect(read).toBe('x'.repeat(199))
  })

  it('finds tags written in capitals, and a title after other tags', () => {
    const html =
      '<HTML><HEAD><META PROPERTY="og:image" CONTENT="https://img.shop.example/a.jpg"><TITLE lang="en">Big sofa</TITLE></HEAD></HTML>'
    expect(parseProductPage(html, URL_)).toMatchObject({
      name: 'Big sofa',
      imageUrl: 'https://img.shop.example/a.jpg',
    })
  })

  it('spends no time on a page made to be slow to read', () => {
    const hostile = [
      page(ld({ '@type': 'Product', name: '<'.repeat(400_000) })),
      `<html><head>${'<meta '.repeat(60_000)}</head></html>`,
      `<html><head>${'<title>'.repeat(50_000)}</head></html>`,
      `<html><head>${'<meta content="'.repeat(30_000)}</head></html>`,
      page(
        `<script type="application/ld+json">${'['.repeat(900_000)}</script>`,
      ),
    ]
    for (const html of hostile) {
      const started = performance.now()
      parseProductPage(html, URL_)
      expect(performance.now() - started).toBeLessThan(250)
    }
  })

  it('reads the size from the table of characteristics when the product data has none', () => {
    const html = `<html><head><title>Wardrobe</title></head><body>
      <script type="application/ld+json">{"@type":"Product","name":"Wardrobe"}</script>
      <table><tr><th>Rozměry po složení</th><td>Šířka: 120 cm, Výška: 200 cm, Hloubka: 58 cm</td></tr>
      <tr><th>Rozměry v nesloženém stavu</th><td>Šířka: 66 cm, Délka: 210 cm, Výška: 25 cm</td></tr></table>
      </body></html>`
    expect(parseProductPage(html, URL_)).toMatchObject({
      name: 'Wardrobe',
      width: 1200,
      height: 2000,
      depth: 580,
      sizeSource: 'specification',
    })
  })

  it('reads the size from the description, and says nothing of a size it did not find', () => {
    const described = `<html><head><title>Sofa</title>
      <meta property="og:description" content="Pohovka, šířka 218 cm, hloubka 102 cm, hloubka sedáku 60 cm">
      </head><body></body></html>`
    const found = parseProductPage(described, URL_)
    expect(found).toMatchObject({
      width: 2180,
      depth: 1020,
      sizeSource: 'description',
    })
    expect(found).not.toHaveProperty('height')
    const bare = parseProductPage(
      '<html><head><title>Sofa</title></head></html>',
      URL_,
    )
    expect(bare).not.toHaveProperty('sizeSource')
    expect(bare).not.toHaveProperty('width')
  })
})

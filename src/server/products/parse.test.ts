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
})

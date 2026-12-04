import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { SHOPS } from '../catalogue/shops'
import { PRODUCT_IMAGE_HOSTS, productImageAddress } from './hosts'

const FIXTURES = fileURLToPath(
  new URL('../catalogue/fixtures', import.meta.url),
)

/** Every picture address the cut-down real feeds name, in the fields the readers take. */
function feedPictures(): string[] {
  const pictures: string[] = []
  for (const file of readdirSync(FIXTURES).filter((name) =>
    name.endsWith('.xml'),
  )) {
    const xml = readFileSync(`${FIXTURES}/${file}`, 'utf8')
    const pattern =
      /<(g:image_link|g:additional_image_link|IMGURL|IMGURL_ALTERNATIVE)>([^<]*)<\/\1>/g
    for (const match of xml.matchAll(pattern))
      pictures.push(
        ...match[2]
          .replaceAll('&amp;', '&')
          .split(';')
          .map((part) => part.trim()),
      )
  }
  return pictures.filter((address) => address !== '')
}

describe('PRODUCT_IMAGE_HOSTS', () => {
  it('names a picture host for every shop of the catalogue', () => {
    const covered = new Set(PRODUCT_IMAGE_HOSTS.flatMap((entry) => entry.shops))
    for (const shop of SHOPS) expect(covered, shop.id).toContain(shop.id)
  })

  it('takes every picture of the feeds, except those of hosts the browser loads itself', () => {
    const pictures = feedPictures()
    expect(pictures.length).toBeGreaterThan(100)
    const direct = new Set(
      PRODUCT_IMAGE_HOSTS.filter((entry) => entry.direct).map(
        (entry) => entry.host,
      ),
    )
    const refused = pictures.filter(
      (address) =>
        !productImageAddress(address) && !direct.has(new URL(address).hostname),
    )
    expect(refused).toEqual([])
  })

  it('leaves Kondela to the browser: its Cloudflare refuses Workers (2026-12-04)', () => {
    expect(
      PRODUCT_IMAGE_HOSTS.find((entry) => entry.host === 'obrazky.kondela.sk')
        ?.direct,
    ).toBe(true)
    expect(
      productImageAddress('https://obrazky.kondela.sk/Files/1/2/a-2000px.png'),
    ).toBeNull()
  })
})

describe('productImageAddress', () => {
  it('takes a shop picture as https', () => {
    expect(
      productImageAddress('https://1.bonami.cz/images/products/1.jpg')?.href,
    ).toBe('https://1.bonami.cz/images/products/1.jpg')
  })

  it('drops the fragment', () => {
    expect(productImageAddress('https://1.bonami.cz/a.jpg#x')?.href).toBe(
      'https://1.bonami.cz/a.jpg',
    )
  })

  it('refuses http, other hosts and look-alikes', () => {
    for (const address of [
      'http://1.bonami.cz/a.jpg',
      'https://img.example/a.jpg',
      'https://1.bonami.cz.evil.example/a.jpg',
      'https://evil1.bonami.cz/a.jpg',
      'https://bonami.cz/a.jpg',
      'https://1.bonami.cz:8443/a.jpg',
      'https://user@1.bonami.cz/a.jpg',
      '//1.bonami.cz/a.jpg',
      '/api/images/1',
      'not an address',
      '',
    ])
      expect(productImageAddress(address), address).toBeNull()
  })

  it('takes the shared Shoptet host only under the shop folder', () => {
    expect(
      productImageAddress(
        'https://cdn.myshoptet.com/usr/www.tvojregal.sk/user/shop/big/1.jpg',
      ),
    ).not.toBeNull()
    expect(
      productImageAddress(
        'https://cdn.myshoptet.com/usr/www.another-shop.cz/1.jpg',
      ),
    ).toBeNull()
    // The folder is compared after the path is made plain: no way out of it with "..".
    expect(
      productImageAddress(
        'https://cdn.myshoptet.com/usr/www.tvojregal.sk/../www.another-shop.cz/1.jpg',
      ),
    ).toBeNull()
  })

  it('refuses an address too long to be a picture', () => {
    expect(
      productImageAddress(`https://1.bonami.cz/${'a'.repeat(2100)}`),
    ).toBeNull()
  })
})

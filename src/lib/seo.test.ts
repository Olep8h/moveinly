import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { OG_IMAGE_SIZE, ogImagePath, seoHead } from './seo'

const ORIGIN = 'https://moveinly.app'
const PAGE = {
  title: 'Privacy policy · moveinly',
  description: 'What we keep.',
  imageAlt: 'A plan with a sofa.',
}

const contentOf = (head: ReturnType<typeof seoHead>, property: string) =>
  head.meta.filter((meta) => 'property' in meta && meta.property === property)

describe('seoHead', () => {
  it('names the page in its language as its one address, and both languages as alternates', () => {
    const head = seoHead({ ...PAGE, path: '/privacy', locale: 'cs' }, ORIGIN)
    expect(head.links).toEqual([
      { rel: 'canonical', href: 'https://moveinly.app/cs/privacy' },
      {
        rel: 'alternate',
        hrefLang: 'en',
        href: 'https://moveinly.app/privacy',
      },
      {
        rel: 'alternate',
        hrefLang: 'cs',
        href: 'https://moveinly.app/cs/privacy',
      },
      {
        rel: 'alternate',
        hrefLang: 'x-default',
        href: 'https://moveinly.app/privacy',
      },
    ])
  })

  it('gives the home page its addresses with and without the Czech prefix', () => {
    const english = seoHead({ ...PAGE, path: '/', locale: 'en' }, ORIGIN)
    expect(english.links[0]).toEqual({
      rel: 'canonical',
      href: 'https://moveinly.app/',
    })
    const czech = seoHead({ ...PAGE, path: '/', locale: 'cs' }, ORIGIN)
    expect(czech.links[0]).toEqual({
      rel: 'canonical',
      href: 'https://moveinly.app/cs',
    })
  })

  it('makes a text-only preview card in the page language', () => {
    const head = seoHead({ ...PAGE, path: '/terms', locale: 'en' }, ORIGIN)
    expect(head.meta).toContainEqual({
      name: 'description',
      content: 'What we keep.',
    })
    expect(contentOf(head, 'og:url')).toEqual([
      { property: 'og:url', content: 'https://moveinly.app/terms' },
    ])
    expect(contentOf(head, 'og:locale')).toEqual([
      { property: 'og:locale', content: 'en_US' },
    ])
    expect(contentOf(head, 'og:locale:alternate')).toEqual([
      { property: 'og:locale:alternate', content: 'cs_CZ' },
    ])
  })

  it('shows the picture of the page language, at its size, also as a large Twitter card', () => {
    const head = seoHead({ ...PAGE, path: '/privacy', locale: 'cs' }, ORIGIN)
    expect(contentOf(head, 'og:image')).toEqual([
      {
        property: 'og:image',
        content: 'https://moveinly.app/og/moveinly-cs.png',
      },
    ])
    expect(head.meta).toContainEqual({
      property: 'og:image:alt',
      content: 'A plan with a sofa.',
    })
    expect(head.meta).toContainEqual({
      property: 'og:image:width',
      content: '1200',
    })
    expect(head.meta).toContainEqual({
      name: 'twitter:card',
      content: 'summary_large_image',
    })
  })

  it('has a picture of 1200 x 630 for every language', () => {
    for (const locale of ['en', 'cs'] as const) {
      const png = readFileSync(`public${ogImagePath(locale)}`)
      // The PNG header: width and height are the first two numbers of IHDR.
      expect(png.readUInt32BE(16)).toBe(OG_IMAGE_SIZE.width)
      expect(png.readUInt32BE(20)).toBe(OG_IMAGE_SIZE.height)
    }
  })

  it('names only the languages the page has', () => {
    const czechOnly = { route: '/will-it-fit', cs: '/cs/vejde-se-nabytek' }
    const head = seoHead(
      { ...PAGE, path: '/will-it-fit', locale: 'cs' },
      ORIGIN,
      [czechOnly],
    )
    expect(head.links).toEqual([
      {
        rel: 'canonical',
        href: 'https://moveinly.app/cs/vejde-se-nabytek',
      },
      {
        rel: 'alternate',
        hrefLang: 'cs',
        href: 'https://moveinly.app/cs/vejde-se-nabytek',
      },
    ])
    expect(contentOf(head, 'og:locale:alternate')).toEqual([])
    expect(() =>
      seoHead({ ...PAGE, path: '/will-it-fit', locale: 'en' }, ORIGIN, [
        czechOnly,
      ]),
    ).toThrow()
  })

  it('refuses a page that is not public', () => {
    expect(() =>
      seoHead({ ...PAGE, path: '/editor', locale: 'en' }, ORIGIN),
    ).toThrow()
  })
})

import { describe, expect, it } from 'vitest'
import { seoHead } from './seo'

const ORIGIN = 'https://moveinly.app'
const PAGE = {
  title: 'Privacy policy · moveinly',
  description: 'What we keep.',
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
    expect(contentOf(head, 'og:image')).toEqual([])
  })

  it('refuses a page that is not public', () => {
    expect(() =>
      seoHead({ ...PAGE, path: '/editor', locale: 'en' }, ORIGIN),
    ).toThrow()
  })
})

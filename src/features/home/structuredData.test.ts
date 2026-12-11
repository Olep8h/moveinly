import { describe, expect, it } from 'vitest'
import { homeStructuredData, jsonLdText } from './structuredData'

const FACTS = {
  locale: 'cs' as const,
  url: 'https://moveinly.app/cs',
  description: 'Plánovač bytu.',
  origin: 'https://moveinly.app',
}

describe('homeStructuredData', () => {
  const graph = homeStructuredData(FACTS)['@graph']
  const ofType = (type: string) => graph.find((node) => node['@type'] === type)

  it('names the organization with its address, logo and contact', () => {
    expect(ofType('Organization')).toEqual({
      '@type': 'Organization',
      '@id': 'https://moveinly.app/#organization',
      name: 'moveinly',
      url: 'https://moveinly.app/',
      logo: 'https://moveinly.app/icon-512.png',
      email: 'hello@moveinly.app',
    })
  })

  it('describes the app as free, on the web, in the page language, published by the organization', () => {
    expect(ofType('SoftwareApplication')).toMatchObject({
      name: 'moveinly',
      url: 'https://moveinly.app/cs',
      description: 'Plánovač bytu.',
      inLanguage: 'cs',
      applicationCategory: 'DesignApplication',
      operatingSystem: 'Web',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'CZK' },
      publisher: { '@id': 'https://moveinly.app/#organization' },
    })
  })

  it('prices the English page in euros', () => {
    const english = homeStructuredData({ ...FACTS, locale: 'en' })['@graph']
    expect(
      english.find((node) => node['@type'] === 'SoftwareApplication'),
    ).toMatchObject({ offers: { priceCurrency: 'EUR' } })
  })
})

describe('jsonLdText', () => {
  it('cannot close the script it is in', () => {
    const text = jsonLdText({ description: '</script><script>alert(1)' })
    expect(text).not.toContain('</script>')
    expect(JSON.parse(text)).toEqual({
      description: '</script><script>alert(1)',
    })
  })
})

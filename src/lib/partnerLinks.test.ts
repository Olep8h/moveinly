import { describe, expect, it } from 'vitest'
import { partnerLink, partnerShopOf } from './partnerLinks'

describe('partnerShopOf', () => {
  it("each shop's program by the link's own host", () => {
    expect(partnerShopOf('https://www.bonami.cz/p/sofa')).toBe('bonami-cz')
    expect(partnerShopOf('https://BONAMI.SK:443/p/sofa')).toBe('bonami-sk')
    expect(partnerShopOf('http://kondela.cz/a')).toBe('kondela-cz')
    expect(partnerShopOf('https://www.kondela.sk/b?x=1')).toBe('kondela-sk')
    expect(partnerShopOf('https://www.nejlevnejsinabytek.cz/c')).toBe(
      'nejlevnejsinabytek-cz',
    )
    expect(partnerShopOf('https://tvojregal.sk/d')).toBe('tvojregal-sk')
  })

  it('not a look-alike host, another shop, or not an address', () => {
    expect(partnerShopOf('https://bonami.cz.evil.com/p')).toBeNull()
    expect(partnerShopOf('https://notbonami.cz/p')).toBeNull()
    expect(partnerShopOf('https://shop.bonami.cz/p')).toBeNull()
    expect(partnerShopOf('https://www.ikea.com/cz/')).toBeNull()
    expect(partnerShopOf('ftp://bonami.cz/p')).toBeNull()
    expect(partnerShopOf('not a url')).toBeNull()
  })
})

describe('partnerLink', () => {
  const templates = { 'bonami-cz': 'https://ehub.cz/c?a=1&url={url}' }

  it("wraps a partner shop's address in its program's link", () => {
    expect(partnerLink('https://www.bonami.cz/p/1', templates)).toEqual({
      href: 'https://ehub.cz/c?a=1&url=https%3A%2F%2Fwww.bonami.cz%2Fp%2F1',
      partner: true,
    })
  })

  it('leaves the address as it is without a template for that program', () => {
    expect(partnerLink('https://www.bonami.sk/p/1', templates)).toEqual({
      href: 'https://www.bonami.sk/p/1',
      partner: false,
    })
    expect(partnerLink('https://www.ikea.com/cz/', templates)).toEqual({
      href: 'https://www.ikea.com/cz/',
      partner: false,
    })
  })
})

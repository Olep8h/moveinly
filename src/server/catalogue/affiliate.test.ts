import { describe, expect, it, vi } from 'vitest'
import { affiliateUrl, deeplinkTemplates } from './affiliate'

describe('affiliateUrl', () => {
  it('puts the product address into the shop template', () => {
    expect(
      affiliateUrl('https://www.bonami.cz/p/pohovka?x=1&y=2', 'bonami-cz', {
        'bonami-cz':
          'https://ehub.cz/system/scripts/click.php?a_aid=A&a_bid=B&desturl={url}',
      }),
    ).toBe(
      'https://ehub.cz/system/scripts/click.php?a_aid=A&a_bid=B&desturl=https%3A%2F%2Fwww.bonami.cz%2Fp%2Fpohovka%3Fx%3D1%26y%3D2',
    )
  })

  it('gives the plain address when the shop has no template', () => {
    expect(affiliateUrl('https://www.bonami.cz/p/x', 'kondela-cz', {})).toBe(
      'https://www.bonami.cz/p/x',
    )
  })
})

describe('deeplinkTemplates', () => {
  it('reads the JSON of the Worker variable, and nothing from a broken one', () => {
    expect(
      deeplinkTemplates('{"bonami-cz":"https://ehub.cz/c?d={url}"}'),
    ).toEqual({ 'bonami-cz': 'https://ehub.cz/c?d={url}' })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(deeplinkTemplates('{not json')).toEqual({})
    expect(deeplinkTemplates('{"nowhere":"https://x/{url}"}')).toEqual({})
    expect(deeplinkTemplates('{"bonami-cz":"no placeholder"}')).toEqual({})
    expect(deeplinkTemplates(undefined)).toEqual({})
    warn.mockRestore()
  })
})

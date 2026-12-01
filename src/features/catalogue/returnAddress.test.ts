import { describe, expect, it } from 'vitest'
import { returnAddress } from './returnAddress'

describe('returnAddress', () => {
  // Coming back from the account page shows the list, not the product view it was opened over.
  it('leaves the product view out of the way back', () => {
    expect(
      returnAddress('/catalog?kind=bed&product=bonami-cz-42&sort=price-asc'),
    ).toBe('/catalog?kind=bed&sort=price-asc')
    expect(returnAddress('/catalog?product=bonami-cz-42')).toBe('/catalog')
    expect(returnAddress('/catalog?product=x&kind=bed#top')).toBe(
      '/catalog?kind=bed#top',
    )
  })

  it('keeps every other address as it is', () => {
    expect(returnAddress('/catalog?kind=bed&q=%22a%20b%22')).toBe(
      '/catalog?kind=bed&q=%22a%20b%22',
    )
    expect(returnAddress('/projects/abc')).toBe('/projects/abc')
    expect(returnAddress('/catalog?productish=1')).toBe('/catalog?productish=1')
  })
})

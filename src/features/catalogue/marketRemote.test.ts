import { describe, expect, it } from 'vitest'
import { marketAnswerOf } from './marketRemote'

describe('marketAnswerOf', () => {
  it('reads the chosen market and the visitor’s', () => {
    expect(
      marketAnswerOf({ status: 'ok', market: 'sk', visitorMarket: 'cz' }),
    ).toEqual({ market: 'sk', visitorMarket: 'cz' })
    expect(
      marketAnswerOf({ status: 'ok', market: null, visitorMarket: 'sk' }),
    ).toEqual({ market: null, visitorMarket: 'sk' })
  })

  it('takes anything else for none, and an unknown visitor for Czechia', () => {
    expect(marketAnswerOf({ market: 'de' })).toEqual({
      market: null,
      visitorMarket: 'cz',
    })
    expect(marketAnswerOf(null)).toEqual({ market: null, visitorMarket: 'cz' })
  })
})

import { describe, expect, it } from 'vitest'
import { formatCrowns } from '../text/format'
import { LIVING_BUDGET, listTotal } from './content'

describe('the living room list', () => {
  it('comes to 48 900 Kč of a 60 000 Kč budget', () => {
    expect(formatCrowns(listTotal(), 'cs')).toBe('48 900 Kč')
    expect(listTotal()).toBeLessThan(LIVING_BUDGET)
  })
})

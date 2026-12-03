import { describe, expect, it } from 'vitest'
import { fieldCommit, sliderCommit } from './budgetField'

const KC = 100

describe('fieldCommit', () => {
  const edited = {
    isEdited: true,
    text: '50 000',
    budget: 30_000 * KC,
    currency: 'CZK' as const,
  }

  it('writes what the person typed', () => {
    expect(fieldCommit(edited)).toBe(50_000 * KC)
  })

  it('writes nothing when the field was only passed through (a stale text after the slider)', () => {
    expect(fieldCommit({ ...edited, isEdited: false, text: '30,000' })).toBe(
      null,
    )
  })

  it('writes nothing before the market (the currency) is known', () => {
    expect(fieldCommit({ ...edited, currency: null })).toBeNull()
  })

  it('writes nothing for the same budget or an unreadable text', () => {
    expect(fieldCommit({ ...edited, text: '30 000' })).toBeNull()
    expect(fieldCommit({ ...edited, text: 'abc' })).toBeNull()
    expect(fieldCommit({ ...edited, text: '', budget: null })).toBeNull()
  })
})

describe('sliderCommit', () => {
  it('writes the released value in the market currency only', () => {
    expect(sliderCommit(50_000 * KC, 30_000 * KC, 'CZK')).toBe(50_000 * KC)
    expect(sliderCommit(30_000 * KC, 30_000 * KC, 'CZK')).toBeNull()
    expect(sliderCommit(50_000 * KC, 30_000 * KC, null)).toBeNull()
  })
})

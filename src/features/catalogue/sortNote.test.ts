import { describe, expect, it } from 'vitest'
import { sortNoteText } from './sortNote'

describe('sortNoteText (review of 2026-11-30, 2.2)', () => {
  it('says what the two orders that are not prices mean', () => {
    expect(sortNoteText('taste')).toBe(
      'Your style first: the colours and materials of your quiz, then the price.',
    )
    expect(sortNoteText('fit')).toBe(
      'The closest to the place first: the least room left.',
    )
  })

  it('says nothing for the prices, which say it themselves', () => {
    expect(sortNoteText('price-asc')).toBeNull()
    expect(sortNoteText('price-desc')).toBeNull()
    expect(sortNoteText('discount')).toBeNull()
  })
})

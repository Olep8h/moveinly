import { describe, expect, it } from 'vitest'
import { message, messageKeys } from './messages'

describe('messages', () => {
  it('has the same keys in both languages', () => {
    expect(messageKeys('en')).toEqual(messageKeys('cs'))
  })

  it('has no empty text', () => {
    for (const locale of ['cs', 'en'] as const)
      for (const key of messageKeys(locale))
        expect(message(locale, key as never).trim()).not.toBe('')
  })

  it('fills in placeholders', () => {
    expect(message('cs', 'picture_rooms_found', { count: 4 })).toBe(
      'Nalezené místnosti: 4',
    )
  })
})

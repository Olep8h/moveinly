import { describe, expect, it } from 'vitest'

import cs from '../../../messages/cs.json'
import en from '../../../messages/en.json'

describe('message catalogs', () => {
  it('cs has exactly the same keys as en', () => {
    expect(Object.keys(cs).sort()).toEqual(Object.keys(en).sort())
  })

  it('has no empty translations', () => {
    for (const catalog of [en, cs]) {
      for (const [key, value] of Object.entries(catalog)) {
        expect(value.trim(), key).not.toBe('')
      }
    }
  })
})

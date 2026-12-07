import { describe, expect, it } from 'vitest'
import { pictureSearchOf } from './pictureSearch'

describe('the guided page address', () => {
  it('keeps the ids it knows', () => {
    expect(pictureSearchOf({ into: 'p-1', draft: 'a1b2c3' })).toEqual({
      into: 'p-1',
      draft: 'a1b2c3',
    })
  })
  it('drops what is not an id', () => {
    expect(pictureSearchOf({ into: '../x', draft: 5, other: 'y' })).toEqual({})
    expect(pictureSearchOf({ draft: 'x'.repeat(65) })).toEqual({})
  })
})

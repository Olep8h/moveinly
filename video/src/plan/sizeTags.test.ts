import { describe, expect, it } from 'vitest'
import { VIEWS } from './flat'
import { sizeTags, sizeText } from './sizeTags'

describe('sizeText', () => {
  it('writes width by depth in centimetres', () => {
    expect(sizeText(1600, 2000, 'cs')).toBe('160 × 200 cm')
  })
})

describe('sizeTags', () => {
  it('places the tags of the whole flat inside the safe area', () => {
    expect(sizeTags(VIEWS.whole, 'cs').map((tag) => tag.id)).toEqual([
      'bed',
      'dining-table',
      'wardrobe',
    ])
  })
})

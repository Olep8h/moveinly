import { describe, expect, it } from 'vitest'
import { roomText, stopText } from './walkMessages'

describe('stopText', () => {
  it('names a narrow passage, its two sides and its width in cm', () => {
    expect(
      stopText({
        kind: 'narrow',
        width: 400,
        between: [
          { kind: 'item', name: 'Bed' },
          { kind: 'item', name: 'Wardrobe' },
        ],
      }),
    ).toBe('Too narrow to pass: 40 cm between Bed and Wardrobe')
  })

  it('says “the wall” between, and an opening when both sides are wall', () => {
    expect(
      stopText({
        kind: 'narrow',
        width: 450,
        between: [{ kind: 'wall' }, { kind: 'item', name: 'Sofa' }],
      }),
    ).toBe('Too narrow to pass: 45 cm between the wall and Sofa')
    expect(
      stopText({
        kind: 'narrow',
        width: 400,
        between: [{ kind: 'wall' }, { kind: 'wall' }],
      }),
    ).toBe('Too narrow to pass: the opening is 40 cm')
  })

  it('says what is in the way', () => {
    expect(stopText({ kind: 'blocked', by: { kind: 'wall' } })).toBe(
      'A wall is in the way',
    )
    expect(
      stopText({ kind: 'blocked', by: { kind: 'item', name: 'Wardrobe' } }),
    ).toBe('Wardrobe is in the way')
    expect(stopText({ kind: 'blocked', by: { kind: 'column' } })).toBe(
      'A column is in the way',
    )
    expect(stopText({ kind: 'blocked', by: { kind: 'item', name: '' } })).toBe(
      'A piece of furniture is in the way',
    )
  })
})

describe('roomText', () => {
  it('says where one is', () => {
    expect(roomText('Kitchen')).toBe('In: Kitchen')
  })
})

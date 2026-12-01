import { describe, expect, it } from 'vitest'
import { nearestItems } from './nearestItems'

const at = (id: string, x: number, y: number) => ({ id, x, y })

describe('the other items, nearest first', () => {
  it('leaves the item out and orders the rest by the distance between centres', () => {
    const sofa = at('sofa', 0, 0)
    const items = [
      at('far', 5000, 0),
      sofa,
      at('near', 0, 800),
      at('mid', 1000, 1000),
    ]
    expect(nearestItems(items, sofa).map((item) => item.id)).toEqual([
      'near',
      'mid',
      'far',
    ])
  })

  it('keeps the plan order between items as far away', () => {
    const sofa = at('sofa', 0, 0)
    const items = [at('b', 1000, 0), at('a', -1000, 0), sofa]
    expect(nearestItems(items, sofa).map((item) => item.id)).toEqual(['b', 'a'])
  })

  it('is empty when the item is alone', () => {
    const sofa = at('sofa', 0, 0)
    expect(nearestItems([sofa], sofa)).toEqual([])
  })
})

import { describe, expect, it } from 'vitest'
import { divideChecklist, isDivided } from './divideChecklist'

const names = {
  'living-kitchen': 'Living room with kitchen',
  living: 'Living room',
  kitchen: 'Kitchen',
  bedroom: 'Bedroom',
  bathroom: 'Bathroom',
  hall: 'Hall',
}

describe('the rooms still to be named', () => {
  it('ticks a room off once one on the plan carries its name', () => {
    const list = divideChecklist('2+kk', names, ['Flat', ' bedroom '])
    expect(list.map(({ name, isDone }) => [name, isDone])).toEqual([
      ['Living room with kitchen', false],
      ['Bedroom', true],
      ['Bathroom', false],
      ['Hall', false],
    ])
    expect(isDivided(list)).toBe(false)
  })
  it('numbers rooms there are several of', () => {
    const list = divideChecklist('3+1', names, ['Bedroom 2'])
    expect(list.filter(({ name }) => name.startsWith('Bedroom'))).toEqual([
      { name: 'Bedroom 1', isDone: false },
      { name: 'Bedroom 2', isDone: true },
    ])
  })
  it('is done when every room is there', () => {
    expect(
      isDivided(
        divideChecklist('1+kk', names, [
          'Living room with kitchen',
          'Bathroom',
          'Hall',
        ]),
      ),
    ).toBe(true)
  })
  it('without a layout offers the usual names and is never done by itself', () => {
    const list = divideChecklist('other', names, ['Kitchen'])
    expect(list.map(({ name }) => name)).toEqual([
      'Living room',
      'Kitchen',
      'Bedroom',
      'Bathroom',
      'Hall',
    ])
    expect(isDivided([])).toBe(false)
  })
})

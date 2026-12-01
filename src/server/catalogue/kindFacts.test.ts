import { describe, expect, it } from 'vitest'
import {
  feedSeats,
  mattressWidthOf,
  roundTableSeats,
  seatsOf,
  sofaSeats,
  tableSeats,
} from './kindFacts'

describe('tableSeats', () => {
  it('60 cm per person along both long sides, ends from 160 x 80 cm', () => {
    expect(tableSeats(1200, 700)).toBe(4)
    expect(tableSeats(1400, 800)).toBe(4)
    expect(tableSeats(1600, 900)).toBe(6)
    expect(tableSeats(2200, 1000)).toBe(8)
  })

  it('one long side under 65 cm deep; a square table 4 from 70 cm', () => {
    expect(tableSeats(1200, 600)).toBe(2)
    expect(tableSeats(800, 800)).toBe(4)
    expect(tableSeats(650, 650)).toBe(2)
    expect(tableSeats(500, 400)).toBeNull()
  })
})

describe('roundTableSeats', () => {
  it('the circumference by 60 cm, rounded down', () => {
    expect(roundTableSeats(1100)).toBe(5)
    expect(roundTableSeats(900)).toBe(4)
    expect(roundTableSeats(1200)).toBe(6)
    expect(roundTableSeats(100)).toBeNull()
  })
})

describe('sofaSeats', () => {
  it('up to 175 cm 2, up to 230 cm 3, beyond 4', () => {
    expect(sofaSeats(1740)).toBe(2)
    expect(sofaSeats(1750)).toBe(2)
    expect(sofaSeats(1751)).toBe(3)
    expect(sofaSeats(2300)).toBe(3)
    expect(sofaSeats(2440)).toBe(4)
  })
})

describe('feedSeats', () => {
  it('reads the number of a seat parameter', () => {
    expect(feedSeats([{ name: 'Počet osob', value: 'pro 6 osob' }])).toBe(6)
    expect(feedSeats([{ name: ' počet miest ', value: '4' }])).toBe(4)
    expect(feedSeats([{ name: 'Počet míst k sezení', value: '5' }])).toBe(5)
    expect(feedSeats([{ name: 'Počet sedadiel', value: '3 sedadlá' }])).toBe(3)
  })

  it('no number, a number outside 1-20 or another parameter gives null', () => {
    expect(feedSeats([{ name: 'Počet osob', value: 'pro rodinu' }])).toBeNull()
    expect(feedSeats([{ name: 'Počet osob', value: 'pro 60 osob' }])).toBeNull()
    expect(feedSeats([{ name: 'Počet osob', value: '0' }])).toBeNull()
    expect(feedSeats([{ name: 'Počet šuplíků', value: '4' }])).toBeNull()
    expect(feedSeats([{ name: 'Maximální počet osob', value: '4' }])).toBeNull()
    expect(feedSeats([])).toBeNull()
  })
})

describe('seatsOf', () => {
  const size = { width: 1200, depth: 700 }

  it('a feed parameter wins over the size', () => {
    expect(
      seatsOf('table', [{ name: 'Počet osob', value: 'pro 6 osob' }], size),
    ).toEqual({ seats: 6, source: 'feed' })
  })

  it('an unreadable parameter falls back to the size', () => {
    for (const value of ['pro rodinu', 'pro 60 osob'])
      expect(seatsOf('table', [{ name: 'Počet osob', value }], size)).toEqual({
        seats: 4,
        source: 'size',
      })
  })

  it('a round table from its width, else its depth', () => {
    expect(seatsOf('table_round', [], { width: 1100, depth: 1100 })).toEqual({
      seats: 5,
      source: 'size',
    })
    expect(seatsOf('table_round', [], { width: null, depth: 900 })).toEqual({
      seats: 4,
      source: 'size',
    })
    expect(seatsOf('table', [], { width: 1200, depth: null })).toBeNull()
  })

  it('sofas from the width; corner and U sofas from the parameter only', () => {
    expect(seatsOf('sofa', [], { width: 2440, depth: 900 })).toEqual({
      seats: 4,
      source: 'size',
    })
    expect(seatsOf('sofa_bed', [], { width: 1600, depth: 900 })).toEqual({
      seats: 2,
      source: 'size',
    })
    expect(seatsOf('sofa', [], { width: null, depth: 900 })).toBeNull()
    expect(seatsOf('sofa_corner', [], { width: 2620, depth: null })).toBeNull()
    expect(
      seatsOf('sofa_corner', [{ name: 'Počet míst k sezení', value: '5' }], {
        width: 2620,
        depth: null,
      }),
    ).toEqual({ seats: 5, source: 'feed' })
  })

  it('other kinds have no seats', () => {
    expect(seatsOf('desk', [], size)).toBeNull()
    expect(
      seatsOf('bench', [{ name: 'Počet osob', value: '3' }], size),
    ).toBeNull()
  })
})

describe('mattressWidthOf', () => {
  it('reads the size in the name', () => {
    expect(
      mattressWidthOf(
        'bed',
        'Tmavě šedá čalouněná dvoulůžková postel s roštem 180x200 cm Basti – Ropez',
        1860,
      ),
    ).toBe(1800)
    expect(
      mattressWidthOf(
        'bed_single',
        'Postel s úložným prostorem, buk, 90x200, OTO',
        null,
      ),
    ).toBe(900)
    expect(mattressWidthOf('bed', 'Postel 160 × 200 cm', null)).toBe(1600)
  })

  it('a size in the name that is not standard gives null, not the width', () => {
    expect(
      mattressWidthOf(
        'bed_single',
        'Svetlosivá čalúnená jednolôžková posteľ s úložným priestorom s roštom 100x200 cm Bunny – Ropez',
        1000,
      ),
    ).toBeNull()
  })

  it('without a size in the name, the bed width less the frame', () => {
    expect(mattressWidthOf('bed', 'Postel Luna', 1660)).toBe(1600)
    expect(mattressWidthOf('bed', 'Postel Luna', 1500)).toBe(1400)
    expect(mattressWidthOf('bed', 'Postel Luna', 1970)).toBeNull()
    expect(mattressWidthOf('bed', 'Postel Luna', 1600)).toBe(1600)
    expect(mattressWidthOf('bed', 'Postel Luna', 800)).toBeNull()
    expect(mattressWidthOf('bed', 'Postel Luna', null)).toBeNull()
  })

  it('a size that is not a bed size is not read', () => {
    expect(mattressWidthOf('bed', 'Postel 2x180 cm', 1660)).toBe(1600)
    expect(mattressWidthOf('bed', 'Postel 160x100', 1660)).toBe(1600)
  })

  it('only beds', () => {
    expect(mattressWidthOf('sofa_bed', 'Pohovka 140x200', 1600)).toBeNull()
  })
})

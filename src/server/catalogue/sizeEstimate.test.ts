import { describe, expect, it } from 'vitest'
import { SIZE_LIMIT_MB, addedRowBytes, expectedSizeMb } from './sizeEstimate'

const empty = {
  images: [],
  description: null,
  params: [],
  seats: null,
  seatsSource: null,
  mattressWidth: null,
  pictureKey: null,
}

describe('addedRowBytes', () => {
  it('a 100-character ASCII description adds 101 bytes over none', () => {
    expect(
      addedRowBytes({ ...empty, description: 'a'.repeat(100) }) -
        addedRowBytes(empty),
    ).toBe(101)
  })

  it('a long or non-ASCII text has a 4-byte header', () => {
    expect(
      addedRowBytes({ ...empty, description: 'ž'.repeat(100) }) -
        addedRowBytes(empty),
    ).toBe(204)
  })

  it('images, params and the small numbers', () => {
    const base = addedRowBytes(empty)
    expect(
      addedRowBytes({ ...empty, images: ['https://a/1.jpg'] }) - base,
    ).toBe(4 + 15)
    expect(
      addedRowBytes({ ...empty, params: [['a', 'b']] }) - base,
    ).toBeCloseTo(1.25 * ('[["a","b"]]'.length - 2))
    expect(
      addedRowBytes({
        ...empty,
        seats: 4,
        seatsSource: 'size',
        mattressWidth: 1600,
      }) - base,
    ).toBe(2 + 5 + 2)
  })
})

describe('addedRowBytes and migration 0006', () => {
  it('counts the picture key the import writes (B6, step 3)', () => {
    expect(
      addedRowBytes({ ...empty, pictureKey: '/images/a.jpeg' }) -
        addedRowBytes(empty),
    ).toBe(15)
  })
})

describe('expectedSizeMb', () => {
  it('adds the growth with its overhead, rounded up to a whole MB', () => {
    expect(
      expectedSizeMb({
        currentMb: 78,
        addedBytes: 50 * 1048576,
        overhead: 1.5,
      }),
    ).toBe(153)
    expect(
      expectedSizeMb({ currentMb: 78.2, addedBytes: 1, overhead: 1 }),
    ).toBe(79)
    expect(SIZE_LIMIT_MB).toBe(250)
  })
})

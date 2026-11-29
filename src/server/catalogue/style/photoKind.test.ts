import { describe, expect, it } from 'vitest'
import { photoKindOf } from './photoKind'

const SIZE = 100
const white = () => new Uint8Array(SIZE * SIZE * 3).fill(255)

describe('photoKindOf', () => {
  it('a white picture is a packshot, a dark one a room', () => {
    expect(photoKindOf(white(), SIZE, SIZE, 3)).toBe('packshot')
    expect(
      photoKindOf(new Uint8Array(SIZE * SIZE * 3).fill(60), SIZE, SIZE, 3),
    ).toBe('interior')
  })

  it('a dark object in the middle of a white picture is still a packshot', () => {
    const picture = white()
    for (let y = 30; y < 70; y++)
      for (let x = 30; x < 70; x++)
        picture.fill(20, (y * SIZE + x) * 3, (y * SIZE + x) * 3 + 3)
    expect(photoKindOf(picture, SIZE, SIZE, 3)).toBe('packshot')
  })

  it('reads four channels too', () => {
    expect(
      photoKindOf(new Uint8Array(SIZE * SIZE * 4).fill(255), SIZE, SIZE, 4),
    ).toBe('packshot')
  })
})

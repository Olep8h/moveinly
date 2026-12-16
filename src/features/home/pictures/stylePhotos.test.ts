import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { QUIZ_PHOTOS, photoPath } from '#/domain/taste/quiz'
import { STYLE_PHOTOS, stylePhotoSrc } from './stylePhotos'

describe("step 1's photos", () => {
  it('are photos of the quiz, each of another style', () => {
    const styles = STYLE_PHOTOS.map(
      ({ id }) => QUIZ_PHOTOS.find((photo) => photo.id === id)?.style,
    )
    expect(styles).not.toContain(undefined)
    expect(new Set(styles).size).toBe(STYLE_PHOTOS.length)
  })

  it('are there to be served', () => {
    for (const { id } of STYLE_PHOTOS) {
      expect(stylePhotoSrc(id)).toBe(photoPath(id, 640))
      expect(existsSync(`public${stylePhotoSrc(id)}`), id).toBe(true)
    }
  })
})

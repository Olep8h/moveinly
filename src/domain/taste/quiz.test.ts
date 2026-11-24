import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  QUIZ_PHOTOS,
  QUIZ_ROUNDS,
  ROUND_IDS,
  photoById,
  photoPath,
  photosOfRound,
} from './quiz'
import { STYLE_IDS } from './styles'

describe('quiz data', () => {
  it('every round has four photos of four different styles', () => {
    for (const round of ROUND_IDS) {
      const photos = photosOfRound(round)
      expect(photos).toHaveLength(4)
      expect(new Set(photos.map((photo) => photo.style)).size).toBe(4)
    }
  })

  it('lists the rounds in order with their kind of room', () => {
    expect(QUIZ_ROUNDS.map((round) => round.id)).toEqual([...ROUND_IDS])
    expect(QUIZ_ROUNDS.map((round) => round.room)).toEqual([
      'living',
      'living',
      'living',
      'living',
      'living',
      'living',
      'bedroom',
      'kitchen',
    ])
  })

  it('every style is shown three to five times', () => {
    const shown = Object.fromEntries(
      STYLE_IDS.map((style) => [
        style,
        QUIZ_PHOTOS.filter((photo) => photo.style === style).length,
      ]),
    )
    expect(shown).toEqual({
      scandinavian: 5,
      japandi: 4,
      minimal: 3,
      'mid-century': 4,
      industrial: 4,
      boho: 4,
      classic: 3,
      rustic: 5,
    })
  })

  it('photo ids are unique and name their style', () => {
    const ids = QUIZ_PHOTOS.map((photo) => photo.id)
    expect(new Set(ids).size).toBe(32)
    for (const photo of QUIZ_PHOTOS) {
      expect(photo.id.startsWith(`${photo.style}-${photo.service}-`)).toBe(true)
      expect(photoById(photo.id)).toBe(photo)
    }
    expect(photoById('nothing')).toBeUndefined()
  })

  it('second styles differ from the main one', () => {
    const second = QUIZ_PHOTOS.filter((photo) => photo.secondStyle)
    expect(second.map((photo) => [photo.style, photo.secondStyle])).toEqual([
      ['industrial', 'boho'],
      ['boho', 'rustic'],
      ['scandinavian', 'rustic'],
    ])
  })

  it('every photo has both files', () => {
    for (const photo of QUIZ_PHOTOS) {
      for (const size of [640, 1280] as const) {
        expect(photoPath(photo.id, size)).toBe(`/quiz/${photo.id}-${size}.webp`)
        expect(existsSync(`public${photoPath(photo.id, size)}`)).toBe(true)
      }
    }
  })

  it('every photo has alt text in both languages', () => {
    for (const photo of QUIZ_PHOTOS) {
      expect(photo.alt.en.trim()).not.toBe('')
      expect(photo.alt.cs.trim()).not.toBe('')
      expect(photo.materials.length).toBeGreaterThan(0)
    }
  })
})

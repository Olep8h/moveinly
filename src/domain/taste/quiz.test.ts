import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  ASKED_MATERIALS,
  PALETTE_BOARDS,
  QUIZ_ROUNDS,
  ROUND_IDS,
  materialPhotoPath,
  photoById,
  photosOfRound,
} from './quiz'
import { photoPath } from './quizPhoto'
import { DUEL_PHOTOS, QUIZ_PHOTOS } from './quizPhotos'
import { V1_PHOTOS, V1_ROUND_IDS } from './quizV1'
import { PALETTE_IDS, TASTE_STYLE_IDS } from './styles'

const ALL = [...V1_PHOTOS, ...QUIZ_PHOTOS, ...DUEL_PHOTOS]

describe('the quiz', () => {
  it('has nine rounds: seven living rooms, a bedroom and a kitchen', () => {
    expect(QUIZ_ROUNDS.map((round) => round.id)).toEqual([...ROUND_IDS])
    expect(QUIZ_ROUNDS.map((round) => round.room)).toEqual([
      ...Array<string>(7).fill('living'),
      'bedroom',
      'kitchen',
    ])
  })

  it('shows four different styles a round, and every style four times', () => {
    for (const round of ROUND_IDS) {
      const styles = photosOfRound(round).map((photo) => photo.style)
      expect(styles).toHaveLength(4)
      expect(new Set(styles).size).toBe(4)
    }
    for (const style of TASTE_STYLE_IDS)
      expect(
        QUIZ_PHOTOS.filter((photo) => photo.style === style),
        style,
      ).toHaveLength(4)
  })

  it('lets every two styles meet in a round', () => {
    const met = new Set(
      ROUND_IDS.flatMap((round) => {
        const styles = photosOfRound(round).map((photo) => photo.style)
        return styles.flatMap((a) => styles.map((b) => `${a}|${b}`))
      }),
    )
    for (const a of TASTE_STYLE_IDS)
      for (const b of TASTE_STYLE_IDS)
        expect(met, `${a} ${b}`).toContain(`${a}|${b}`)
  })

  it('has two more photos of every style for the rounds of two', () => {
    for (const style of TASTE_STYLE_IDS)
      expect(
        DUEL_PHOTOS.filter((photo) => photo.style === style),
        style,
      ).toHaveLength(2)
  })

  it('shows every palette at least three times', () => {
    for (const palette of PALETTE_IDS)
      expect(
        QUIZ_PHOTOS.filter((photo) => photo.palette === palette).length,
        palette,
      ).toBeGreaterThanOrEqual(3)
  })

  it('has a board of five colours for every palette, and a picture of every material asked about', () => {
    for (const palette of PALETTE_IDS)
      expect(new Set(PALETTE_BOARDS[palette]).size).toBe(5)
    for (const material of ASKED_MATERIALS)
      expect(existsSync(`public${materialPhotoPath(material)}`)).toBe(true)
  })
})

describe('the photos of both versions', () => {
  it('have unique ids that name their style, and are found by them', () => {
    expect(new Set(ALL.map((photo) => photo.id)).size).toBe(32 + 36 + 18)
    for (const photo of ALL) {
      expect(photo.id.startsWith(`${photo.style}-${photo.service}-`)).toBe(true)
      expect(photoById(photo.id)).toBe(photo)
    }
    expect(photoById('nothing')).toBeUndefined()
  })

  it('are all there to be served', () => {
    for (const { id } of ALL)
      for (const size of [640, 1280] as const) {
        expect(photoPath(id, size)).toBe(`/quiz/${id}-${size}.webp`)
        expect(existsSync(`public${photoPath(id, size)}`), id).toBe(true)
      }
  })

  it('have alt text in both languages and at least one material', () => {
    for (const photo of ALL) {
      expect(photo.alt.en.trim()).not.toBe('')
      expect(photo.alt.cs.trim()).not.toBe('')
      expect(photo.materials.length).toBeGreaterThan(0)
    }
  })

  it('are named in SOURCES.md with their page', () => {
    const sources = readFileSync('public/quiz/SOURCES.md', 'utf8')
    for (const photo of ALL) {
      expect(sources, photo.id).toContain(`| ${photo.id} `)
      expect(sources, photo.id).toContain(photo.source)
    }
    for (const material of ASKED_MATERIALS)
      expect(sources).toContain(`| materials/${material} `)
  })
})

describe('the first quiz', () => {
  it('keeps its eight rounds of four for the profiles made from it', () => {
    expect(V1_PHOTOS).toHaveLength(32)
    for (const round of V1_ROUND_IDS)
      expect(V1_PHOTOS.filter((photo) => photo.round === round)).toHaveLength(4)
  })
})

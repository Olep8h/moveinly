import { describe, expect, it } from 'vitest'
import { progressOf } from './progress'
import { SAMPLE_DRAFT } from './fixtures/sampleDraft'

describe('progressOf', () => {
  it('is nothing before the answer starts', () => {
    expect(progressOf('')).toEqual({ rooms: 0, openings: 0 })
  })

  it('counts the rooms and openings of a whole answer', () => {
    expect(progressOf(JSON.stringify(SAMPLE_DRAFT))).toEqual({
      rooms: SAMPLE_DRAFT.rooms.length,
      openings: SAMPLE_DRAFT.openings.length,
    })
  })

  it('counts what is written so far, wherever the text is cut', () => {
    const text = JSON.stringify(SAMPLE_DRAFT, null, 1)
    let rooms = 0
    let openings = 0
    for (let end = 0; end <= text.length; end += 7) {
      const now = progressOf(text.slice(0, end))
      expect(now.rooms).toBeGreaterThanOrEqual(rooms)
      expect(now.openings).toBeGreaterThanOrEqual(openings)
      rooms = now.rooms
      openings = now.openings
    }
    expect(progressOf(text)).toEqual({ rooms: 2, openings: 3 })
  })

  it('is not misled by the words inside the texts', () => {
    const text = JSON.stringify({
      labels: [
        { text: '"type": "door" "labelledArea": 5', at: { x: 0, y: 0 } },
      ],
      warnings: [{ code: 'other', room: null, text: '"labelledArea":' }],
    })
    expect(progressOf(text)).toEqual({ rooms: 0, openings: 0 })
  })
})

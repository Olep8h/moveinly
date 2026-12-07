import { describe, expect, it } from 'vitest'
import { announcementOf, elapsedText, progressLines } from './progressView'

const states = (lines: Array<{ id: string; state: string }>) =>
  Object.fromEntries(lines.map((line) => [line.id, line.state]))

describe('the reading step', () => {
  it('before the answer: prepared, sending, nothing counted yet', () => {
    const { before, after } = progressLines({ stage: 'sending' })
    expect(states(before)).toEqual({ prepared: 'done', sent: 'active' })
    expect(after.every((line) => line.state === 'waiting')).toBe(true)
  })
  it('while the model thinks: only the reading is active', () => {
    const { after } = progressLines({
      stage: 'reading',
      phase: 'thinking',
      rooms: 0,
      openings: 0,
    })
    expect(states(after)).toEqual({
      reading: 'active',
      rooms: 'waiting',
      openings: 'waiting',
      checking: 'waiting',
    })
  })
  it('as rooms come, then openings', () => {
    const rooms = progressLines({
      stage: 'reading',
      phase: 'writing',
      rooms: 4,
      openings: 0,
    }).after
    expect(states(rooms)).toMatchObject({ reading: 'done', rooms: 'active' })
    expect(rooms.find((line) => line.id === 'rooms')).toMatchObject({
      count: 4,
    })
    const openings = progressLines({
      stage: 'reading',
      phase: 'writing',
      rooms: 6,
      openings: 3,
    }).after
    expect(states(openings)).toMatchObject({
      rooms: 'done',
      openings: 'active',
    })
  })
  it('our check last', () => {
    const { after } = progressLines({
      stage: 'checking',
      rooms: 6,
      openings: 10,
    })
    expect(states(after)).toEqual({
      reading: 'done',
      rooms: 'done',
      openings: 'done',
      checking: 'active',
    })
  })
})

describe('what the live region says', () => {
  it('says a step once, not every count', () => {
    const reading = (rooms: number, openings: number) =>
      announcementOf({ stage: 'reading', phase: 'writing', rooms, openings })
    expect(reading(2, 0)).toEqual({ key: 'reading' })
    expect(reading(5, 0)).toEqual(reading(2, 0))
    expect(reading(6, 1)).toEqual({ key: 'rooms', count: 6 })
    expect(reading(6, 4)).toEqual(reading(6, 1))
    expect(
      announcementOf({ stage: 'checking', rooms: 6, openings: 9 }),
    ).toEqual({
      key: 'checking',
      rooms: 6,
      openings: 9,
    })
  })
})

describe('the time so far', () => {
  it('reads like a clock', () => {
    expect(elapsedText(9_400)).toBe('0:09')
    expect(elapsedText(65_000)).toBe('1:05')
    expect(elapsedText(-5)).toBe('0:00')
  })
})

import { describe, expect, it } from 'vitest'
import {
  CAPTION_LABELS_FROM_MS,
  CAPTION_LAYOUT_FROM_MS,
  CAPTION_LONG_FROM_MS,
  announcementOf,
  elapsedText,
  progressLines,
  readingCaptionOf,
} from './progressView'
import type { ReadingPhase } from './remote'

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

describe('the caption over the picture', () => {
  const at = (phase: ReadingPhase, seconds: number, rooms = 0, openings = 0) =>
    readingCaptionOf(
      { stage: 'reading', phase, rooms, openings },
      seconds * 1000,
    )

  it('has none while the picture is on its way', () => {
    expect(readingCaptionOf({ stage: 'sending' }, 3_000)).toBeNull()
  })
  it('says the reading is starting until the model begins', () => {
    expect(at('waiting', 4)).toBe('starting')
    expect(at('waiting', 40)).toBe('starting')
  })
  it('while the model thinks, moves on with the time, not on every second', () => {
    expect(at('thinking', 5)).toBe('sheet')
    expect(at('thinking', CAPTION_LABELS_FROM_MS / 1000 - 0.001)).toBe('sheet')
    expect(at('thinking', CAPTION_LABELS_FROM_MS / 1000)).toBe('labels')
    expect(at('thinking', CAPTION_LAYOUT_FROM_MS / 1000)).toBe('layout')
    expect(at('thinking', 60)).toBe('layout')
  })
  it('says so when it takes longer than most, until the answer is written', () => {
    expect(at('thinking', CAPTION_LONG_FROM_MS / 1000)).toBe('long')
    expect(at('waiting', CAPTION_LONG_FROM_MS / 1000)).toBe('long')
    expect(at('writing', 90)).toBe('tracing')
  })
  it('follows what the answer holds once it is written', () => {
    expect(at('writing', 30)).toBe('tracing')
    expect(at('writing', 31, 4)).toBe('tracing')
    expect(at('writing', 35, 6, 2)).toBe('openings')
    expect(
      readingCaptionOf({ stage: 'checking', rooms: 6, openings: 9 }, 40_000),
    ).toBe('checking')
  })
})

describe('what the live region says', () => {
  it('says the caption as it changes, a step once, not every count', () => {
    const reading = (rooms: number, openings: number) =>
      announcementOf(
        { stage: 'reading', phase: 'writing', rooms, openings },
        30_000,
      )
    expect(reading(2, 0)).toEqual({ key: 'caption', caption: 'tracing' })
    expect(reading(5, 0)).toEqual(reading(2, 0))
    expect(reading(6, 1)).toEqual({ key: 'rooms', count: 6 })
    expect(reading(6, 4)).toEqual(reading(6, 1))
    expect(announcementOf({ stage: 'sending' }, 1_000)).toEqual({
      key: 'sending',
    })
    expect(
      announcementOf(
        { stage: 'reading', phase: 'thinking', rooms: 0, openings: 0 },
        20_000,
      ),
    ).toEqual({ key: 'caption', caption: 'labels' })
    expect(
      announcementOf({ stage: 'checking', rooms: 6, openings: 9 }, 40_000),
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

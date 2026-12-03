import { describe, expect, it } from 'vitest'
import {
  countryOptions,
  markedDone,
  screenSizeOf,
  whenOf,
} from './feedbackView'
import type { AdminFeedback } from './remote'

const row = (overrides: Partial<AdminFeedback> = {}): AdminFeedback => ({
  id: '3b1f7a52-8c6e-4f0a-9d4e-1a2b3c4d5e6f',
  createdAt: '2026-12-03T10:42:00.000Z',
  topic: 'bug',
  country: null,
  shops: null,
  message: 'The wall does not move.',
  replyEmail: null,
  fromAccount: true,
  page: '/editor',
  locale: 'en',
  viewportW: 1440,
  viewportH: 900,
  dpr: 1,
  build: 'abc1234',
  hasScreenshot: false,
  doneAt: null,
  ...overrides,
})

describe('countryOptions', () => {
  it('names each country of the rows once, with its count, sorted by name', () => {
    const rows = [
      row({ country: 'PL' }),
      row({ country: 'DE' }),
      row({ country: 'PL' }),
      row({ country: null }),
    ]
    expect(countryOptions(rows, undefined, 'en')).toEqual([
      { code: 'DE', name: 'Germany', count: 1 },
      { code: 'PL', name: 'Poland', count: 2 },
    ])
  })

  it('names them in the page language', () => {
    expect(countryOptions([row({ country: 'DE' })], undefined, 'cs')).toEqual([
      { code: 'DE', name: 'Německo', count: 1 },
    ])
  })

  it('keeps the chosen country even when no row has it', () => {
    expect(countryOptions([], 'SK', 'en')).toEqual([
      { code: 'SK', name: 'Slovakia', count: 0 },
    ])
  })
})

describe('whenOf', () => {
  const now = new Date('2026-12-03T15:00:00')
  it('says today and yesterday with the time, else the date', () => {
    expect(
      whenOf(new Date('2026-12-03T11:42:00').toISOString(), now, 'en'),
    ).toEqual({
      day: 'today',
      text: '11:42',
    })
    expect(
      whenOf(new Date('2026-12-02T09:05:00').toISOString(), now, 'en'),
    ).toEqual({
      day: 'yesterday',
      text: '09:05',
    })
    expect(
      whenOf(new Date('2026-12-01T09:05:00').toISOString(), now, 'en'),
    ).toEqual({
      day: 'date',
      text: 'Dec 1',
    })
    expect(
      whenOf(new Date('2025-11-30T09:05:00').toISOString(), now, 'en'),
    ).toEqual({
      day: 'date',
      text: 'Nov 30, 2025',
    })
  })
})

describe('screenSizeOf', () => {
  it('gives the window in CSS pixels, and the pixel ratio when it is not 1', () => {
    expect(screenSizeOf(row())).toBe('1440 × 900')
    expect(screenSizeOf(row({ viewportW: 390, viewportH: 844, dpr: 3 }))).toBe(
      '390 × 844 @3x',
    )
    expect(screenSizeOf(row({ dpr: 1.25 }))).toBe('1440 × 900 @1.25x')
  })
})

describe('markedDone', () => {
  it('marks one message done and leaves the rest', () => {
    const other = row({ id: 'other' })
    const at = new Date('2026-12-03T12:00:00Z')
    const result = markedDone([row(), other], row().id, at)
    expect(result[0].doneAt).toBe('2026-12-03T12:00:00.000Z')
    expect(result[1]).toBe(other)
  })

  it('keeps the first date of a message already done', () => {
    const done = row({ doneAt: '2026-12-01T00:00:00.000Z' })
    expect(markedDone([done], done.id, new Date())[0]).toBe(done)
  })
})

describe('whenOf in Czech', () => {
  it('writes the date the Czech way', () => {
    const now = new Date('2026-12-03T15:00:00')
    expect(
      whenOf(new Date('2026-12-01T09:05:00').toISOString(), now, 'cs'),
    ).toEqual({
      day: 'date',
      text: '1. 12.',
    })
  })
})

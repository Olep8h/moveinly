import { describe, expect, it } from 'vitest'
import { EVENT_NAMES } from '#/server/events/names'
import { funnelIsEmpty, weekStartOf } from './funnelView'

const counts = (value = 0) =>
  Object.fromEntries(EVENT_NAMES.map((name) => [name, value])) as Record<
    (typeof EVENT_NAMES)[number],
    number
  >

describe('weekStartOf', () => {
  it('gives the Monday an ISO week starts on', () => {
    expect(weekStartOf('2026-W49')?.toISOString()).toBe(
      '2026-11-30T00:00:00.000Z',
    )
    expect(weekStartOf('2026-W01')?.toISOString()).toBe(
      '2025-12-29T00:00:00.000Z',
    )
    expect(weekStartOf('2021-W01')?.toISOString()).toBe(
      '2021-01-04T00:00:00.000Z',
    )
    expect(weekStartOf('2020-W53')?.toISOString()).toBe(
      '2020-12-28T00:00:00.000Z',
    )
  })

  it('is null for something else', () => {
    expect(weekStartOf('2026-49')).toBeNull()
    expect(weekStartOf('2026-W54')).toBeNull()
  })
})

describe('funnelIsEmpty', () => {
  it('is true when no step has anyone in any week', () => {
    expect(funnelIsEmpty([{ week: '2026-W49', counts: counts() }])).toBe(true)
    expect(funnelIsEmpty([])).toBe(true)
    expect(
      funnelIsEmpty([
        { week: '2026-W49', counts: counts() },
        { week: '2026-W48', counts: { ...counts(), returned: 1 } },
      ]),
    ).toBe(false)
  })
})

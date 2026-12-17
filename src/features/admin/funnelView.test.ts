import { describe, expect, it } from 'vitest'
import { EVENT_NAMES } from '#/server/events/names'
import {
  ALL_VISITS,
  funnelIsEmpty,
  signUpLoss,
  visitsBy,
  weekStartOf,
} from './funnelView'
import type { GuestWeekCount } from '#/server/events/guestStore'
import type { VisitFilter } from './funnelView'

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

const visit = (
  step: string,
  visits: number,
  more: Partial<GuestWeekCount> = {},
): GuestWeekCount => ({
  week: '2026-W51',
  step,
  locale: 'cs',
  phone: false,
  visits,
  ...more,
})

describe('funnelIsEmpty', () => {
  it('is true when no step has anyone in any week', () => {
    const none = { week: '2026-W49', counts: counts() }
    expect(funnelIsEmpty({ weeks: [none], guests: [] })).toBe(true)
    expect(funnelIsEmpty({ weeks: [], guests: [] })).toBe(true)
    const some = { week: '2026-W48', counts: { ...counts(), returned: 1 } }
    expect(funnelIsEmpty({ weeks: [none, some], guests: [] })).toBe(false)
    expect(
      funnelIsEmpty({ weeks: [none], guests: [visit('home_viewed', 1)] }),
    ).toBe(false)
  })
})

describe('visitsBy', () => {
  it('adds up the visits the filter lets through', () => {
    const guests = [
      visit('home_viewed', 5),
      visit('home_viewed', 3, { phone: true }),
      visit('home_viewed', 2, { locale: 'en', phone: true }),
      visit('home_viewed', 7, { week: '2026-W50' }),
    ]
    const of = (filter: Partial<VisitFilter>) =>
      visitsBy(guests, { ...ALL_VISITS, ...filter })
        .get('2026-W51')
        ?.get('home_viewed')
    expect(of({})).toBe(10)
    expect(of({ device: 'phone' })).toBe(5)
    expect(of({ device: 'other' })).toBe(5)
    expect(of({ device: 'phone', locale: 'cs' })).toBe(3)
    expect(of({ device: 'other', locale: 'en' })).toBeUndefined()
  })
})

describe('signUpLoss', () => {
  const weeks = [
    { week: '2026-W51', counts: { ...counts(), signed_up: 2 } },
    { week: '2026-W50', counts: { ...counts(), signed_up: 1 } },
    { week: '2026-W49', counts: { ...counts(), signed_up: 50 } },
  ]

  it('compares accounts made with visits that saw the form, over two weeks', () => {
    const guests = [
      visit('signup_viewed', 6),
      visit('signup_viewed', 4, { week: '2026-W50', phone: true }),
      visit('signup_viewed', 90, { week: '2026-W49' }),
    ]
    expect(signUpLoss({ weeks, guests })).toEqual({
      seen: 10,
      done: 3,
      lost: 70,
    })
  })

  it('is never below zero, and nothing while no visit saw the form', () => {
    expect(
      signUpLoss({ weeks, guests: [visit('signup_viewed', 1)] })?.lost,
    ).toBe(0)
    expect(signUpLoss({ weeks, guests: [] })).toBeNull()
  })
})

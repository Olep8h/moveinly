import { describe, expect, it } from 'vitest'
import { timeAgo } from './timeAgo'

const NOW = Date.UTC(2026, 10, 30, 12)
const SECOND = 1000
const MINUTE = 60 * SECOND
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

describe('timeAgo', () => {
  it('says how long ago, in the largest unit that fits', () => {
    expect(timeAgo(NOW - 20 * SECOND, NOW, 'en')).toBe('now')
    expect(timeAgo(NOW - 2 * MINUTE, NOW, 'en')).toBe('2 minutes ago')
    expect(timeAgo(NOW - 3 * HOUR, NOW, 'en')).toBe('3 hours ago')
    expect(timeAgo(NOW - DAY, NOW, 'en')).toBe('yesterday')
    expect(timeAgo(NOW - 3 * DAY, NOW, 'en')).toBe('3 days ago')
    expect(timeAgo(NOW - 14 * DAY, NOW, 'en')).toBe('2 weeks ago')
    expect(timeAgo(NOW - 60 * DAY, NOW, 'en')).toBe('2 months ago')
    expect(timeAgo(NOW - 800 * DAY, NOW, 'en')).toBe('2 years ago')
  })

  it('speaks the locale', () => {
    expect(timeAgo(NOW - 2 * MINUTE, NOW, 'cs')).toBe('před 2 minutami')
    expect(timeAgo(NOW - 3 * DAY, NOW, 'cs')).toBe('před 3 dny')
  })

  it('takes a time ahead of the clock (another device) as now', () => {
    expect(timeAgo(NOW + 5 * MINUTE, NOW, 'en')).toBe('now')
  })
})

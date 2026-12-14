import { describe, expect, it } from 'vitest'
import { isDue, lastSunday, readStamp } from './schedule'

// Local times, as the Mac has them: 13 December 2026 is a Sunday.
const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute)

describe('when the Mac makes a backup', () => {
  it('finds the last Sunday 09:00', () => {
    expect(lastSunday(at(13, 9))).toEqual(at(13, 9))
    expect(lastSunday(at(13, 8, 59))).toEqual(at(6, 9))
    expect(lastSunday(at(14, 0))).toEqual(at(13, 9))
    expect(lastSunday(at(19, 23))).toEqual(at(13, 9))
    expect(lastSunday(new Date(2027, 0, 1, 12))).toEqual(at(27, 9))
  })

  it('keeps to 09:00 over a change of the clocks', () => {
    // Monday after the last Sunday of March.
    expect(lastSunday(new Date(2027, 2, 29, 7)).getHours()).toBe(9)
  })

  it('runs once a week, and makes up for a missed or failed Sunday', () => {
    expect(isDue(null, at(16, 12))).toBe(true)
    expect(isDue(at(6, 9, 1), at(12, 9))).toBe(false)
    expect(isDue(at(6, 9, 1), at(13, 9))).toBe(true)
    // The Mac was off on Sunday, or Sunday's run failed.
    expect(isDue(at(6, 9, 1), at(14, 20))).toBe(true)
    expect(isDue(at(14, 20), at(15, 9))).toBe(false)
    expect(isDue(at(14, 20), at(20, 9))).toBe(true)
  })

  it('reads the stamp, and takes nonsense for no backup', () => {
    const now = at(14, 9)
    expect(readStamp(`${at(13, 9).toISOString()}\n`, now)).toEqual(at(13, 9))
    expect(readStamp('', now)).toBeNull()
    expect(readStamp('yesterday', now)).toBeNull()
    expect(readStamp(at(15, 9).toISOString(), now)).toBeNull()
  })
})

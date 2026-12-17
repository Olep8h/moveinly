import { describe, expect, it } from 'vitest'
import { isStageSeen } from './stageSeen'

describe('isStageSeen', () => {
  it('is half of the stage on the screen', () => {
    expect(isStageSeen({ shown: 200, stage: 400, screen: 800 })).toBe(true)
    expect(isStageSeen({ shown: 199, stage: 400, screen: 800 })).toBe(false)
  })

  it('is also a stage that fills half of a low screen (a phone on its side)', () => {
    expect(isStageSeen({ shown: 180, stage: 560, screen: 360 })).toBe(true)
    expect(isStageSeen({ shown: 170, stage: 560, screen: 360 })).toBe(false)
  })

  it('is not a stage with no size', () => {
    expect(isStageSeen({ shown: 0, stage: 0, screen: 800 })).toBe(false)
  })
})

import { describe, expect, it } from 'vitest'
import { MOTION, SPRING, springProgress } from './motion'
import { ROLL_MS, rollAt } from './rolling'

describe('rollAt', () => {
  it('takes the `reveal` time', () => {
    expect(ROLL_MS).toBe(MOTION.reveal * 1000)
  })

  it('starts where the numbers were', () => {
    expect(rollAt([1000, 50], [2000, 80], 0)).toEqual({
      values: [1000, 50],
      done: false,
    })
  })

  it('moves every number along the `settle` spring, in whole minor units', () => {
    const progress = springProgress(SPRING.settle, 0.1)
    expect(rollAt([1000, 2000], [2000, 1000], 100).values).toEqual([
      Math.round(1000 + 1000 * progress),
      Math.round(2000 - 1000 * progress),
    ])
  })

  it('ends exactly on the new numbers', () => {
    expect(rollAt([1000], [1999], ROLL_MS)).toEqual({
      values: [1999],
      done: true,
    })
    expect(rollAt([1000], [1999], ROLL_MS * 3).values).toEqual([1999])
  })

  it('never passes the new number on the way (settle hardly overshoots; a sum never shows more than it is)', () => {
    for (let ms = 0; ms <= ROLL_MS; ms += 10) {
      const [value = 0] = rollAt([0], [126_000_00], ms).values
      expect(value).toBeLessThanOrEqual(126_000_00)
    }
  })
})

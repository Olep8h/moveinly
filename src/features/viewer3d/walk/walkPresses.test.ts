import { describe, expect, it } from 'vitest'
import { minPressSeconds } from './walkCamera'
import { framePieces } from './walkPresses'
import type { WalkKey } from './walkCamera'

const keys = (...list: WalkKey[]) => new Set<WalkKey>(list)

describe('framePieces', () => {
  it('a held key acts the whole frame and counts it', () => {
    const { pieces, done, finished } = framePieces(
      keys('forward'),
      new Map(),
      keys(),
      0.05,
    )
    expect(pieces).toEqual([{ keys: keys('forward'), seconds: 0.05 }])
    expect(done.get('forward')).toBeCloseTo(0.05, 9)
    expect(finished).toEqual([])
  })

  it('a key let go early acts only until its step is made, however long the frames', () => {
    const turn = minPressSeconds('turnLeft')
    // Let go before any frame: one long frame gives exactly the 10° step.
    const first = framePieces(
      keys('turnLeft'),
      new Map(),
      keys('turnLeft'),
      0.1,
    )
    expect(first.pieces).toEqual([{ keys: keys('turnLeft'), seconds: 0.1 }])
    const second = framePieces(
      keys('turnLeft'),
      first.done,
      keys('turnLeft'),
      0.1,
    )
    expect(second.pieces[0].seconds).toBeCloseTo(turn - 0.1, 9)
    expect(second.finished).toEqual(['turnLeft'])
  })

  it('held keys and an early one act side by side', () => {
    const { pieces } = framePieces(
      keys('forward', 'turnLeft'),
      new Map<WalkKey, number>([
        ['turnLeft', minPressSeconds('turnLeft') - 0.01],
      ]),
      keys('turnLeft'),
      0.05,
    )
    expect(pieces[0]).toEqual({ keys: keys('forward'), seconds: 0.05 })
    expect(pieces[1].keys).toEqual(keys('turnLeft'))
    expect(pieces[1].seconds).toBeCloseTo(0.01, 9)
  })

  it('a tap still making its step, tapped again, makes two', () => {
    const turn = minPressSeconds('turnLeft')
    // The second tap leaves the key with a step and a half to go (done = 0.5 step - 1 step).
    const { pieces } = framePieces(
      keys('turnLeft'),
      new Map<WalkKey, number>([['turnLeft', -turn / 2]]),
      keys('turnLeft'),
      1,
    )
    expect(pieces[0].seconds).toBeCloseTo(turn * 1.5, 9)
  })
})

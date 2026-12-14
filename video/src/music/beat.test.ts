import { describe, expect, it } from 'vitest'
import { beatIn, cascadeOnBeat, onBeat, TOUCHDOWN_MS } from './beat'

const ROOM = { earlier: 200, later: 200 }

describe('the beat in a scene', () => {
  it('counts from the film’s first frame, in the scene’s own time', () => {
    expect(beatIn(undefined, 180)).toBeNull()
    expect(beatIn(120, 0)).toEqual({ everyMs: 500, firstMs: 0 })
    // A scene from second 6 that plays its timings 1.5 times faster.
    expect(beatIn(120, 180, 1.5)).toEqual({ everyMs: 750, firstMs: -9000 })
  })

  it('moves an accent to the nearest beat within its room', () => {
    const beat = { everyMs: 800, firstMs: -300 }
    expect(onBeat(500, ROOM, beat)).toBe(500)
    expect(onBeat(600, ROOM, beat)).toBe(500)
    expect(onBeat(1200, ROOM, beat)).toBe(1300)
    expect(onBeat(1200, { earlier: 400, later: 50 }, beat)).toBe(900)
  })

  it('takes a half beat when no whole one is near, and leaves the rest alone', () => {
    const beat = { everyMs: 800, firstMs: 0 }
    expect(onBeat(1250, ROOM, beat)).toBe(1200)
    expect(onBeat(1000, { earlier: 100, later: 100 }, beat)).toBe(1000)
    expect(onBeat(1234, ROOM, null)).toBe(1234)
  })

  it('touches down after a fraction of a second', () => {
    expect(TOUCHDOWN_MS).toBeGreaterThan(50)
    expect(TOUCHDOWN_MS).toBeLessThan(400)
  })

  it('lands the first and the last piece on a beat or a half one', () => {
    const plain = { firstMs: 200, eachMs: 70 }
    expect(cascadeOnBeat(17, plain, null)).toBe(plain)
    for (const bpm of [70, 84, 96, 110, 128]) {
      const beat = beatIn(bpm, 180)
      if (!beat) throw new Error('No beat')
      const { firstMs, eachMs } = cascadeOnBeat(17, plain, beat)
      expect(firstMs).toBeGreaterThanOrEqual(0)
      for (const start of [firstMs, firstMs + 16 * eachMs]) {
        const halves =
          (start + TOUCHDOWN_MS - beat.firstMs) / (beat.everyMs / 2)
        expect(Math.abs(halves - Math.round(halves))).toBeLessThan(1e-6)
      }
      // Never much slower than it was: the size tags still have their time.
      expect(16 * eachMs).toBeLessThanOrEqual(16 * 70 + beat.everyMs / 4 + 1)
    }
  })
})

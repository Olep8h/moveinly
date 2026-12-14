import { describe, expect, it } from 'vitest'
import { gainFor, volumeAt } from './music'

describe('the music under a film', () => {
  it('is brought to -18 LUFS', () => {
    expect(gainFor({ lufs: -9.5, truePeakDb: -0.3 })).toBe(-8.5)
    expect(gainFor({ lufs: -22, truePeakDb: -12 })).toBe(4)
  })

  it('stays quieter when its peaks would pass the limit', () => {
    expect(gainFor({ lufs: -26, truePeakDb: -5 })).toBe(3)
  })

  it('fades in over half a second and out over the last one', () => {
    const film = { durationInFrames: 300, fps: 30 }
    const at = (frame: number) => volumeAt(frame, film, 0)
    expect(at(0)).toBe(0)
    expect(at(7.5)).toBeCloseTo(0.5)
    expect(at(15)).toBe(1)
    expect(at(269)).toBe(1)
    expect(at(284)).toBeCloseTo(0.5)
    expect(at(299)).toBe(0)
    expect(volumeAt(100, film, -6)).toBeCloseTo(0.501, 3)
  })
})

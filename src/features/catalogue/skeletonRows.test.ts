import { describe, expect, it } from 'vitest'
import { MIN_SKELETON_ROWS, skeletonRowCount } from './skeletonRows'

describe('skeletonRowCount', () => {
  it('fills the window: rows by its height, the last one cut', () => {
    expect(skeletonRowCount(1400, 120)).toBe(12)
    expect(skeletonRowCount(1440, 120)).toBe(12)
    expect(skeletonRowCount(1441, 120)).toBe(13)
  })

  it('never fewer than eight', () => {
    expect(MIN_SKELETON_ROWS).toBe(8)
    expect(skeletonRowCount(400, 124)).toBe(8)
    expect(skeletonRowCount(800, 120)).toBe(8)
  })

  it('eight while the window is not known (the server, the first render)', () => {
    expect(skeletonRowCount(null, 120)).toBe(8)
  })

  it('no more than a very tall window can show', () => {
    expect(skeletonRowCount(100_000, 120)).toBe(40)
  })
})

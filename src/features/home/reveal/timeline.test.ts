import { describe, expect, it } from 'vitest'
import { MOTION } from '#/lib/motion'
import { REVEAL_TOTAL_MS, revealTimeline } from './timeline'

const counts = {
  walls: 5,
  windows: 5,
  doors: 5,
  names: 5,
  items: 9,
}

describe('the home page’s plan reveal (H1)', () => {
  const steps = revealTimeline(counts)
  const ends = (part: string) =>
    steps.filter((step) => step.part === part).map((s) => s.delay + s.duration)
  const starts = (part: string) =>
    steps.filter((step) => step.part === part).map((s) => s.delay)

  it('is over within 5 s, the longest anything may move by itself', () => {
    expect(REVEAL_TOTAL_MS).toBe(4100)
    for (const step of steps)
      expect(step.delay + step.duration).toBeLessThanOrEqual(REVEAL_TOTAL_MS)
    expect(Math.max(...steps.map((s) => s.delay + s.duration))).toBe(
      REVEAL_TOTAL_MS,
    )
  })

  it('has a step for every part of the picture', () => {
    for (const [part, count] of Object.entries(counts))
      expect(starts(part.slice(0, -1))).toHaveLength(count)
    for (const part of ['dimension', 'size', 'tag', 'budget', 'bar'])
      expect(starts(part).length).toBeGreaterThan(0)
  })

  it('tells the story in order: walls, then openings, names, furniture, the price, the budget', () => {
    expect(Math.min(...starts('window'))).toBeGreaterThan(
      Math.min(...starts('wall')),
    )
    expect(Math.min(...starts('name'))).toBeGreaterThan(
      Math.min(...starts('door')),
    )
    expect(Math.min(...starts('item'))).toBeGreaterThan(
      Math.min(...starts('name')),
    )
    expect(Math.min(...starts('tag'))).toBeGreaterThanOrEqual(
      Math.max(...ends('item')),
    )
    expect(Math.min(...starts('bar'))).toBeGreaterThan(
      Math.min(...starts('budget')),
    )
  })

  it('moves furniture and the price with the landing spring, and the budget with the settling one', () => {
    for (const step of steps.filter((s) => ['item', 'tag'].includes(s.part)))
      expect(step.easing).toBe('var(--ease-land)')
    for (const step of steps.filter((s) => s.part === 'bar'))
      expect(step.easing).toBe('var(--ease-settle)')
  })

  it('opens windows and names rooms on the base duration', () => {
    for (const step of steps.filter((s) => ['window', 'name'].includes(s.part)))
      expect(step.duration).toBe(MOTION.base * 1000)
  })
})

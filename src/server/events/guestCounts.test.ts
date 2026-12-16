import { describe, expect, it } from 'vitest'
import { memoryCounter } from './fixtures/memoryCounter'
import { guestCounterOf, guestCounterOver } from './guestCounts'

const visit = {
  day: '2026-12-16',
  steps: ['home_viewed', 'quiz_started'],
  locale: 'cs' as const,
  phone: true,
}

describe('the counter', () => {
  it('adds one to each step of a visit, in one written row', async () => {
    const { counter, writes } = memoryCounter()
    await counter.add(visit)
    await counter.add({ ...visit, steps: ['home_viewed'] })
    expect(writes()).toBe(2)
    expect(await counter.counts()).toEqual([
      {
        day: '2026-12-16',
        step: 'home_viewed',
        locale: 'cs',
        phone: true,
        visits: 2,
      },
      {
        day: '2026-12-16',
        step: 'quiz_started',
        locale: 'cs',
        phone: true,
        visits: 1,
      },
    ])
  })

  it('keeps languages, devices and days apart, and counts a repeated step once', async () => {
    const { counter } = memoryCounter()
    const steps = ['home_viewed', 'home_viewed']
    await counter.add({ ...visit, steps })
    await counter.add({ ...visit, steps, locale: 'en' })
    await counter.add({ ...visit, steps, phone: false })
    await counter.add({ ...visit, steps, day: '2026-12-17' })
    const counts = await counter.counts()
    expect(counts).toHaveLength(4)
    expect(counts.every(({ visits }) => visits === 1)).toBe(true)
  })

  it('forgets the days named and no other', async () => {
    const { counter, data } = memoryCounter()
    await counter.add(visit)
    await counter.add({ ...visit, day: '2026-12-17' })
    await counter.forget(['2026-12-16'])
    expect([...data.keys()]).toEqual(['day:2026-12-17'])
  })

  it('leaves out a step a later version stored', async () => {
    const { counter, data } = memoryCounter()
    data.set('day:2026-12-16', { 'tea_made|cs|p': 3, 'quiz_done|cs|o': 1 })
    expect(await counter.counts()).toMatchObject([{ step: 'quiz_done' }])
  })

  it('rejects when the object does not answer', async () => {
    const counter = guestCounterOver(() => ({
      fetch: () => Promise.resolve(new Response(null, { status: 500 })),
    }))
    await expect(counter.add(visit)).rejects.toThrow()
  })

  it('is not there without the binding', () => {
    expect(guestCounterOf(undefined)).toBeNull()
  })
})

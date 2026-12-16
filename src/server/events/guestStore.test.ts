import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { guestCounts } from '#/db/schema'
import { memoryCounter } from './fixtures/memoryCounter'
import { copyGuestCounts, guestFunnel, isoWeekOf } from './guestStore'
import type { ProjectsDb } from '#/server/projects/store'

let db: ProjectsDb

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
})

const NIGHT = new Date('2026-12-17T02:17:00Z')
const visit = (day: string, steps = ['home_viewed']) => ({
  day,
  steps,
  locale: 'cs' as const,
  phone: false,
})

describe('copyGuestCounts', () => {
  it('moves finished days and leaves today with the counter', async () => {
    const { counter, data } = memoryCounter()
    await counter.add(visit('2026-12-15'))
    await counter.add(visit('2026-12-16'))
    await counter.add(visit('2026-12-16'))
    await counter.add(visit('2026-12-17'))
    expect(await copyGuestCounts(db, counter, NIGHT)).toBe(2)
    expect(await db.select().from(guestCounts)).toMatchObject([
      { day: '2026-12-15', step: 'home_viewed', visits: 1 },
      { day: '2026-12-16', step: 'home_viewed', visits: 2 },
    ])
    expect([...data.keys()]).toEqual(['day:2026-12-17'])
    expect(await copyGuestCounts(db, counter, NIGHT)).toBe(0)
  })

  it('writes the same sums again after a night that broke before forgetting', async () => {
    const { counter } = memoryCounter()
    await counter.add(visit('2026-12-16'))
    const broken = {
      ...counter,
      forget: () => Promise.reject(new Error('down')),
    }
    await expect(copyGuestCounts(db, broken, NIGHT)).rejects.toThrow()
    expect(await copyGuestCounts(db, counter, NIGHT)).toBe(1)
    expect(await db.select().from(guestCounts)).toMatchObject([{ visits: 1 }])
  })
})

describe('isoWeekOf', () => {
  it('goes by the Thursday, over the turn of a year too', () => {
    expect(isoWeekOf('2026-12-16')).toBe('2026-W51')
    expect(isoWeekOf('2026-12-20')).toBe('2026-W51')
    expect(isoWeekOf('2026-12-21')).toBe('2026-W52')
    expect(isoWeekOf('2027-01-03')).toBe('2026-W53')
    expect(isoWeekOf('2027-01-04')).toBe('2027-W01')
    expect(isoWeekOf('2024-12-30')).toBe('2025-W01')
  })
})

describe('guestFunnel', () => {
  it("sums each week's days, the stored and the counter's, each day once", async () => {
    const { counter } = memoryCounter()
    await counter.add(visit('2026-12-14'))
    await counter.add(visit('2026-12-15'))
    // Copied, but the counter still holds both days.
    const keeping = { ...counter, forget: () => Promise.resolve() }
    await copyGuestCounts(db, keeping, NIGHT)
    await counter.add(visit('2026-12-17', ['home_viewed', 'quiz_done']))
    await db.insert(guestCounts).values([
      // The first day of the two weeks asked for, and one before it.
      {
        day: '2026-12-07',
        step: 'home_viewed',
        locale: 'en',
        phone: true,
        visits: 5,
      },
      {
        day: '2026-12-06',
        step: 'home_viewed',
        locale: 'en',
        phone: true,
        visits: 9,
      },
    ])
    const rows = await guestFunnel(db, counter, 2, NIGHT)
    expect(rows).toHaveLength(3)
    expect(rows).toEqual(
      expect.arrayContaining([
        {
          week: '2026-W50',
          step: 'home_viewed',
          locale: 'en',
          phone: true,
          visits: 5,
        },
        {
          week: '2026-W51',
          step: 'home_viewed',
          locale: 'cs',
          phone: false,
          visits: 3,
        },
        {
          week: '2026-W51',
          step: 'quiz_done',
          locale: 'cs',
          phone: false,
          visits: 1,
        },
      ]),
    )
  })

  it('reads what is stored where there is no counter', async () => {
    expect(await guestFunnel(db, null, 12, NIGHT)).toEqual([])
  })
})

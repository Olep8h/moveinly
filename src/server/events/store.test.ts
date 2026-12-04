import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { funnelWeeks, productEvents } from '#/db/schema'
import { EVENT_NAMES, isEventName } from './names'
import {
  freezeFunnelWeeks,
  recordEvent,
  removeEventsOf,
  removeUnconfirmedSignUps,
  weeklyFunnel,
} from './store'
import type { ProjectsDb } from '#/server/projects/store'

let db: ProjectsDb

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
})

/** Wednesday of ISO week 2026-W49. */
const WED = new Date('2026-12-02T10:00:00Z')
const day = (offset: number) => new Date(WED.getTime() + offset * 86_400_000)

describe('event names', () => {
  it('are the funnel steps, each once', () => {
    expect(EVENT_NAMES).toHaveLength(16)
    expect(new Set(EVENT_NAMES).size).toBe(EVENT_NAMES.length)
    expect(isEventName('room_drawn')).toBe(true)
    expect(isEventName('plan_saved')).toBe(false)
    expect(isEventName(7)).toBe(false)
  })
})

describe('recordEvent', () => {
  it('keeps the first time only', async () => {
    await recordEvent(db, 'ann', 'room_drawn', WED)
    await recordEvent(db, 'ann', 'room_drawn', WED)
    await recordEvent(db, 'ann', 'room_drawn', day(3))
    const rows = await db.select().from(productEvents)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      ownerId: 'ann',
      name: 'room_drawn',
      day: '2026-12-02',
    })
    expect(rows[0].createdAt.toISOString()).toBe(WED.toISOString())
  })

  it('keeps returned and shop_opened once a day', async () => {
    await recordEvent(db, 'ann', 'returned', WED)
    await recordEvent(db, 'ann', 'returned', day(0.5))
    await recordEvent(db, 'ann', 'returned', day(1))
    await recordEvent(db, 'ann', 'shop_opened', WED)
    await recordEvent(db, 'ann', 'shop_opened', WED)
    const rows = await db.select().from(productEvents)
    expect(rows.filter((row) => row.name === 'returned')).toHaveLength(2)
    expect(rows.filter((row) => row.name === 'shop_opened')).toHaveLength(1)
  })

  it('keeps each account apart', async () => {
    await recordEvent(db, 'ann', 'item_added', WED)
    await recordEvent(db, 'bob', 'item_added', WED)
    expect(await db.select().from(productEvents)).toHaveLength(2)
  })

  it('takes the day in UTC', async () => {
    await recordEvent(db, 'ann', 'returned', new Date('2026-12-02T23:30:00Z'))
    await recordEvent(db, 'ann', 'returned', new Date('2026-12-03T00:30:00Z'))
    const days = (await db.select().from(productEvents)).map((row) => row.day)
    expect(days.sort()).toEqual(['2026-12-02', '2026-12-03'])
  })
})

describe('weeklyFunnel', () => {
  it('counts distinct accounts per name per ISO week, newest week first', async () => {
    await recordEvent(db, 'ann', 'returned', WED)
    await recordEvent(db, 'ann', 'returned', day(1))
    await recordEvent(db, 'bob', 'returned', day(2))
    await recordEvent(db, 'ann', 'room_drawn', WED)
    // The week before.
    await recordEvent(db, 'cid', 'signed_up', day(-7))
    await recordEvent(db, 'cid', 'returned', day(-7))

    const funnel = await weeklyFunnel(db, 3, day(4), [])
    expect(funnel.map((row) => row.week)).toEqual([
      '2026-W49',
      '2026-W48',
      '2026-W47',
    ])
    expect(funnel[0].counts.returned).toBe(2)
    expect(funnel[0].counts.room_drawn).toBe(1)
    expect(funnel[0].counts.signed_up).toBe(0)
    expect(funnel[1].counts.signed_up).toBe(1)
    expect(funnel[1].counts.returned).toBe(1)
    expect(Object.values(funnel[2].counts).every((count) => count === 0)).toBe(
      true,
    )
    expect(Object.keys(funnel[2].counts).sort()).toEqual(
      [...EVENT_NAMES].sort(),
    )
  })

  it('leaves out weeks older than asked for', async () => {
    await recordEvent(db, 'ann', 'signed_up', day(-21))
    const funnel = await weeklyFunnel(db, 2, WED, [])
    expect(funnel).toHaveLength(2)
    expect(funnel.every((row) => row.counts.signed_up === 0)).toBe(true)
  })

  it('names ISO weeks across a new year', async () => {
    await recordEvent(db, 'ann', 'signed_up', new Date('2027-01-01T12:00:00Z'))
    const funnel = await weeklyFunnel(
      db,
      2,
      new Date('2027-01-05T12:00:00Z'),
      [],
    )
    expect(funnel.map((row) => row.week)).toEqual(['2027-W01', '2026-W53'])
    expect(funnel[1].counts.signed_up).toBe(1)
  })
})

describe("the owner's own accounts", () => {
  it('are left out of the weekly funnel', async () => {
    await recordEvent(db, 'owner', 'returned', WED)
    await recordEvent(db, 'owner', 'signed_up', WED)
    await recordEvent(db, 'ann', 'returned', WED)
    const funnel = await weeklyFunnel(db, 1, WED, ['owner', 'other-owner'])
    expect(funnel[0].counts.returned).toBe(1)
    expect(funnel[0].counts.signed_up).toBe(0)
  })

  it('are left out of the kept weekly sums', async () => {
    await recordEvent(db, 'owner', 'returned', day(-7))
    await recordEvent(db, 'owner', 'quiz_done', day(-7))
    await recordEvent(db, 'ann', 'returned', day(-7))
    await freezeFunnelWeeks(db, WED, ['owner'])
    const rows = await db.select().from(funnelWeeks)
    expect(rows.find((row) => row.name === 'returned')?.accounts).toBe(1)
    expect(rows.find((row) => row.name === 'quiz_done')?.accounts).toBe(0)
    // The kept week shows the same in the funnel.
    const funnel = await weeklyFunnel(db, 2, WED, ['owner'])
    expect(funnel[1].counts.returned).toBe(1)
    expect(funnel[1].counts.quiz_done).toBe(0)
  })

  it('leave a week of nothing but theirs empty, and still kept', async () => {
    await recordEvent(db, 'owner', 'returned', day(-7))
    expect(await freezeFunnelWeeks(db, WED, ['owner'])).toBe(1)
    const rows = await db.select().from(funnelWeeks)
    expect(rows.every((row) => row.accounts === 0)).toBe(true)
  })
})

describe('removeEventsOf', () => {
  it("removes one account's events and leaves the others'", async () => {
    await recordEvent(db, 'ann', 'signed_up', WED)
    await recordEvent(db, 'ann', 'returned', WED)
    await recordEvent(db, 'ann', 'returned', day(1))
    await recordEvent(db, 'bob', 'signed_up', WED)
    expect(await removeEventsOf(db, 'ann')).toBe(3)
    const rows = await db.select().from(productEvents)
    expect(rows.map((row) => row.ownerId)).toEqual(['bob'])
    expect(await removeEventsOf(db, 'ann')).toBe(0)
  })
})

describe('freezeFunnelWeeks', () => {
  it('keeps the sums of every finished week, without accounts, and not the current week', async () => {
    await recordEvent(db, 'cid', 'signed_up', day(-7))
    await recordEvent(db, 'cid', 'returned', day(-7))
    await recordEvent(db, 'ann', 'returned', WED)
    expect(await freezeFunnelWeeks(db, WED, [])).toBe(1)
    const rows = await db.select().from(funnelWeeks)
    expect(new Set(rows.map((row) => row.week))).toEqual(new Set(['2026-W48']))
    expect(rows).toHaveLength(EVENT_NAMES.length)
    expect(rows.find((row) => row.name === 'signed_up')?.accounts).toBe(1)
    expect(rows.find((row) => row.name === 'quiz_done')?.accounts).toBe(0)
    expect(Object.keys(rows[0]).sort()).toEqual(
      ['accounts', 'frozenAt', 'name', 'week'].sort(),
    )
  })

  it('never changes a week it has kept', async () => {
    await recordEvent(db, 'cid', 'signed_up', day(-7))
    await freezeFunnelWeeks(db, WED, [])
    await removeEventsOf(db, 'cid')
    expect(await freezeFunnelWeeks(db, day(1), [])).toBe(0)
    const funnel = await weeklyFunnel(db, 2, day(1), [])
    expect(funnel[1]).toMatchObject({ week: '2026-W48' })
    expect(funnel[1].counts.signed_up).toBe(1)
  })

  it('does nothing while there are no events', async () => {
    expect(await freezeFunnelWeeks(db, WED, [])).toBe(0)
  })
})

describe('removeUnconfirmedSignUps', () => {
  it('removes a sign-up never confirmed after 30 days, and keeps confirmed and recent ones', async () => {
    await recordEvent(db, 'ann', 'signed_up', day(-31))
    await recordEvent(db, 'bob', 'signed_up', day(-31))
    await recordEvent(db, 'bob', 'email_confirmed', day(-30))
    await recordEvent(db, 'cid', 'signed_up', day(-29))
    // Another step of an account never confirmed is not a sign-up: it stays.
    await recordEvent(db, 'ann', 'returned', day(-31))
    expect(await removeUnconfirmedSignUps(db, WED)).toBe(1)
    const rows = await db.select().from(productEvents)
    expect(rows.map((row) => `${row.ownerId}:${row.name}`).sort()).toEqual([
      'ann:returned',
      'bob:email_confirmed',
      'bob:signed_up',
      'cid:signed_up',
    ])
  })
})

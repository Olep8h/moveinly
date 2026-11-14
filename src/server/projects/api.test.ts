import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyPlan } from '#/domain'
import { answerProjectsRequest, projectsRequestSchema } from './api'
import type { ProjectsDb } from './store'

const ID = '0b7e1c1e-6d0b-4d0f-9d38-3b1f7f5f0a01'
let db: ProjectsDb

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
})

describe('requests about projects', () => {
  it('answers nobody who is not signed in, whatever is asked', async () => {
    for (const userId of [null, ''])
      expect(
        await answerProjectsRequest(db, userId, { action: 'list' }),
      ).toEqual({ status: 'signed-out' })
    expect(
      await answerProjectsRequest(null, 'ann', { action: 'list' }),
    ).toEqual({ status: 'unavailable' })
  })

  it('stores, lists, gives out and deletes for the one who is signed in', async () => {
    const put = await answerProjectsRequest(db, 'ann', {
      action: 'put',
      id: ID,
      name: 'Flat',
      plan: createEmptyPlan(),
      baseRevision: null,
    })
    expect(put).toMatchObject({
      status: 'ok',
      action: 'put',
      result: { ok: true, project: { revision: 1 } },
    })
    expect(
      await answerProjectsRequest(db, 'ann', { action: 'list' }),
    ).toMatchObject({ status: 'ok', projects: [{ id: ID, name: 'Flat' }] })
    expect(await answerProjectsRequest(db, 'bob', { action: 'list' })).toEqual({
      status: 'ok',
      action: 'list',
      projects: [],
    })
    expect(
      await answerProjectsRequest(db, 'bob', { action: 'get', id: ID }),
    ).toEqual({ status: 'ok', action: 'get', project: null })
    expect(
      await answerProjectsRequest(db, 'ann', {
        action: 'remove',
        id: ID,
        baseRevision: 1,
      }),
    ).toEqual({ status: 'ok', action: 'remove', result: 'removed' })
  })

  it('removes everything of one account when it is closed, and nothing of another', async () => {
    const other = '0b7e1c1e-6d0b-4d0f-9d38-3b1f7f5f0a02'
    for (const [owner, id] of [
      ['ann', ID],
      ['bob', other],
    ] as const)
      await answerProjectsRequest(db, owner, {
        action: 'put',
        id,
        name: 'Flat',
        plan: createEmptyPlan(),
        baseRevision: null,
      })
    await answerProjectsRequest(db, 'ann', {
      action: 'remove',
      id: ID,
      baseRevision: 1,
    })
    // The deleted one goes for good as well.
    expect(await answerProjectsRequest(db, 'ann', { action: 'purge' })).toEqual(
      { status: 'ok', action: 'purge', removed: 1 },
    )
    expect(
      await answerProjectsRequest(db, 'ann', { action: 'list' }),
    ).toMatchObject({ projects: [] })
    expect(
      await answerProjectsRequest(db, 'bob', { action: 'list' }),
    ).toMatchObject({ projects: [{ id: other }] })
    expect(await answerProjectsRequest(db, null, { action: 'purge' })).toEqual({
      status: 'signed-out',
    })
  })

  it('accepts only requests of a known shape', () => {
    const ok = (value: unknown) =>
      projectsRequestSchema.safeParse(value).success
    expect(ok({ action: 'list' })).toBe(true)
    expect(
      ok({ action: 'put', id: ID, name: 'Flat', plan: {}, baseRevision: null }),
    ).toBe(true)
    expect(ok({ action: 'list', ownerId: 'bob' })).toBe(false)
    expect(ok({ action: 'get', id: 'not-an-id' })).toBe(false)
    expect(
      ok({ action: 'put', id: ID, name: 'Flat', plan: {}, baseRevision: 0 }),
    ).toBe(false)
    expect(ok({ action: 'remove', id: ID })).toBe(false)
    expect(ok({ action: 'drop-table' })).toBe(false)
  })
})

import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyPlan } from '#/domain'
import { answerProjectsRequest, projectsRequestSchema } from './api'
import type { ProjectsRequest } from './api'
import type { ProjectsDb } from './store'

const ID = '0b7e1c1e-6d0b-4d0f-9d38-3b1f7f5f0a01'
const OTHER = '0b7e1c1e-6d0b-4d0f-9d38-3b1f7f5f0a02'
let db: ProjectsDb

type Asked = ProjectsRequest extends infer R
  ? R extends ProjectsRequest
    ? Omit<R, 'ownerId'>
    : never
  : never

/** A request as the browser of `user` makes it: for that user's own account. */
const ask = (user: string, request: Asked) =>
  answerProjectsRequest(db, user, {
    ...request,
    ownerId: user,
  })
const put = (user: string, id: string) =>
  ask(user, {
    action: 'put',
    id,
    name: 'Flat',
    plan: createEmptyPlan(),
    baseRevision: null,
  })

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
})

describe('requests about projects', () => {
  it('answers nobody who is not signed in, whatever is asked', async () => {
    for (const userId of [null, ''])
      expect(
        await answerProjectsRequest(db, userId, {
          action: 'list',
          ownerId: 'ann',
        }),
      ).toEqual({ status: 'signed-out' })
    expect(
      await answerProjectsRequest(null, 'ann', {
        action: 'list',
        ownerId: 'ann',
      }),
    ).toEqual({ status: 'unavailable' })
  })

  it('does nothing when the one signed in is not the account the request is for', async () => {
    await put('ann', ID)
    // Bob has signed in, in another tab; this page still thinks it is Ann's.
    for (const request of [
      { action: 'list', ownerId: 'ann' },
      { action: 'get', id: ID, ownerId: 'ann' },
      {
        action: 'put',
        id: OTHER,
        name: "Ann's draft",
        plan: createEmptyPlan(),
        baseRevision: null,
        ownerId: 'ann',
      },
      { action: 'remove', id: ID, baseRevision: 1, ownerId: 'ann' },
      { action: 'purge', ownerId: 'ann' },
    ] as const)
      expect(await answerProjectsRequest(db, 'bob', request)).toEqual({
        status: 'other-user',
      })
    expect(await ask('bob', { action: 'list' })).toMatchObject({ projects: [] })
    expect(await ask('ann', { action: 'list' })).toMatchObject({
      projects: [{ id: ID, isDeleted: false }],
    })
  })

  it('stores, lists, gives out and deletes for the one who is signed in', async () => {
    expect(await put('ann', ID)).toMatchObject({
      status: 'ok',
      action: 'put',
      result: { ok: true, project: { revision: 1 } },
    })
    expect(await ask('ann', { action: 'list' })).toMatchObject({
      status: 'ok',
      projects: [{ id: ID, name: 'Flat' }],
    })
    expect(await ask('bob', { action: 'list' })).toEqual({
      status: 'ok',
      action: 'list',
      projects: [],
    })
    expect(await ask('bob', { action: 'get', id: ID })).toEqual({
      status: 'ok',
      action: 'get',
      project: null,
    })
    expect(
      await ask('ann', { action: 'remove', id: ID, baseRevision: 1 }),
    ).toEqual({ status: 'ok', action: 'remove', result: 'removed' })
  })

  it('removes everything of one account when it is closed, and nothing of another', async () => {
    await put('ann', ID)
    await put('bob', OTHER)
    await ask('ann', { action: 'remove', id: ID, baseRevision: 1 })
    // The deleted one goes for good as well.
    expect(await ask('ann', { action: 'purge' })).toEqual({
      status: 'ok',
      action: 'purge',
      removed: 1,
    })
    expect(await ask('ann', { action: 'list' })).toMatchObject({ projects: [] })
    expect(await ask('bob', { action: 'list' })).toMatchObject({
      projects: [{ id: OTHER }],
    })
  })

  it('says "not now" when the database fails, and nothing about why', async () => {
    const broken = new Proxy(
      {},
      {
        get: () => () => {
          throw new Error('Failed query: select secret')
        },
      },
    ) as ProjectsDb
    expect(
      await answerProjectsRequest(broken, 'ann', {
        action: 'list',
        ownerId: 'ann',
      }),
    ).toEqual({ status: 'unavailable' })
  })

  it('accepts only requests of a known shape', () => {
    const ok = (value: unknown) =>
      projectsRequestSchema.safeParse(value).success
    expect(ok({ action: 'list', ownerId: 'ann' })).toBe(true)
    expect(
      ok({
        action: 'put',
        id: ID,
        name: 'Flat',
        plan: {},
        baseRevision: null,
        ownerId: 'ann',
      }),
    ).toBe(true)
    expect(ok({ action: 'list' })).toBe(false)
    expect(ok({ action: 'list', ownerId: '' })).toBe(false)
    expect(ok({ action: 'list', ownerId: 'ann', extra: 1 })).toBe(false)
    expect(ok({ action: 'get', id: 'not-an-id', ownerId: 'ann' })).toBe(false)
    expect(
      ok({
        action: 'put',
        id: ID,
        name: 'Flat',
        plan: {},
        baseRevision: 0,
        ownerId: 'ann',
      }),
    ).toBe(false)
    expect(ok({ action: 'remove', id: ID, ownerId: 'ann' })).toBe(false)
    expect(ok({ action: 'drop-table', ownerId: 'ann' })).toBe(false)
  })
})

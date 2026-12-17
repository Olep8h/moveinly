import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  deleteAccountSettings,
  getCatalogueMarket,
  setCatalogueMarket,
} from '#/server/catalogue/settings'
import {
  answerGettingStartedRequest,
  getGettingStarted,
  setGettingStarted,
} from './gettingStarted'
import type { ProjectsDb } from '#/server/projects/store'

let db: ProjectsDb
const T0 = new Date('2026-11-30T10:00:00Z')
const URL = 'https://app.test/api/account/getting-started'

beforeEach(async () => {
  const database = drizzle(new PGlite())
  await migrate(database, { migrationsFolder: './drizzle' })
  db = database
})

function request(
  method: string,
  options: { body?: string; origin?: string; owner?: string } = {},
): Request {
  return new Request(URL, {
    method,
    headers: {
      'x-owner-id': options.owner ?? 'ann',
      origin: options.origin ?? 'https://app.test',
      'content-type': 'application/json',
    },
    body: options.body,
  })
}
const send = async (req: Request, userId: string | null = 'ann') => {
  const response = await answerGettingStartedRequest(req, { userId, db })
  return { status: response.status, json: (await response.json()) as unknown }
}

describe('the getting-started flags', () => {
  it('are both off for an account with no settings', async () => {
    expect(await getGettingStarted(db, 'ann')).toEqual({
      dismissed: false,
      choseFromCatalogue: false,
      tourSeen: false,
    })
  })

  it('are set one by one, without touching the market', async () => {
    await setCatalogueMarket(db, 'ann', 'sk', T0)
    await setGettingStarted(db, 'ann', { choseFromCatalogue: true }, T0)
    expect(await getGettingStarted(db, 'ann')).toEqual({
      dismissed: false,
      choseFromCatalogue: true,
      tourSeen: false,
    })
    await setGettingStarted(db, 'ann', { dismissed: true }, T0)
    expect(await getGettingStarted(db, 'ann')).toEqual({
      dismissed: true,
      choseFromCatalogue: true,
      tourSeen: false,
    })
    expect(await getCatalogueMarket(db, 'ann')).toBe('sk')
  })

  it('are kept when a market is chosen later', async () => {
    await setGettingStarted(db, 'ann', { dismissed: true }, T0)
    expect(await getCatalogueMarket(db, 'ann')).toBeNull()
    await setCatalogueMarket(db, 'ann', 'cz', T0)
    expect(await getCatalogueMarket(db, 'ann')).toBe('cz')
    expect(await getGettingStarted(db, 'ann')).toEqual({
      dismissed: true,
      choseFromCatalogue: false,
      tourSeen: false,
    })
  })

  it('remember the tour of the editor beside the others', async () => {
    await setGettingStarted(db, 'ann', { dismissed: true }, T0)
    await setGettingStarted(db, 'ann', { tourSeen: true }, T0)
    expect(await getGettingStarted(db, 'ann')).toEqual({
      dismissed: true,
      choseFromCatalogue: false,
      tourSeen: true,
    })
    const all = JSON.stringify({
      dismissed: true,
      choseFromCatalogue: true,
      tourSeen: true,
    })
    expect((await send(request('PUT', { body: all }))).status).toBe(200)
  })

  it('belong to one account, and go with its settings', async () => {
    await setGettingStarted(db, 'ann', { dismissed: true }, T0)
    expect((await getGettingStarted(db, 'bob')).dismissed).toBe(false)
    await deleteAccountSettings(db, 'ann')
    expect((await getGettingStarted(db, 'ann')).dismissed).toBe(false)
  })
})

describe('answerGettingStartedRequest', () => {
  it('reads the flags, and sets each', async () => {
    expect(await send(request('GET'))).toEqual({
      status: 200,
      json: {
        status: 'ok',
        dismissed: false,
        choseFromCatalogue: false,
        tourSeen: false,
      },
    })
    expect(
      await send(
        request('PUT', { body: JSON.stringify({ choseFromCatalogue: true }) }),
      ),
    ).toEqual({
      status: 200,
      json: {
        status: 'ok',
        dismissed: false,
        choseFromCatalogue: true,
        tourSeen: false,
      },
    })
    expect(
      await send(request('PUT', { body: JSON.stringify({ dismissed: true }) })),
    ).toEqual({
      status: 200,
      json: {
        status: 'ok',
        dismissed: true,
        choseFromCatalogue: true,
        tourSeen: false,
      },
    })
    expect((await send(request('GET'))).json).toEqual({
      status: 'ok',
      dismissed: true,
      choseFromCatalogue: true,
      tourSeen: false,
    })
  })

  it('refuses the signed out, another account, another site, a bad body and a big one', async () => {
    const dismiss = JSON.stringify({ dismissed: true })
    expect((await send(request('GET'), null)).status).toBe(401)
    expect((await send(request('GET', { owner: 'bob' }))).status).toBe(409)
    expect(
      (
        await send(
          request('PUT', { body: dismiss, origin: 'https://evil.test' }),
        )
      ).status,
    ).toBe(403)
    // A flag is only ever turned on.
    expect(
      (
        await send(
          request('PUT', { body: JSON.stringify({ dismissed: false }) }),
        )
      ).status,
    ).toBe(400)
    expect(
      (await send(request('PUT', { body: JSON.stringify({ market: 'sk' }) })))
        .status,
    ).toBe(400)
    expect((await send(request('PUT', { body: '{}' }))).status).toBe(400)
    expect((await send(request('PUT', { body: 'not json' }))).status).toBe(400)
    expect((await send(request('PUT', { body: 'x'.repeat(200) }))).status).toBe(
      413,
    )
    expect((await send(request('DELETE'))).status).toBe(405)
    expect(await getGettingStarted(db, 'ann')).toEqual({
      dismissed: false,
      choseFromCatalogue: false,
      tourSeen: false,
    })
  })

  it('is unavailable without a database', async () => {
    const response = await answerGettingStartedRequest(request('GET'), {
      userId: 'ann',
      db: null,
    })
    expect(response.status).toBe(503)
  })
})

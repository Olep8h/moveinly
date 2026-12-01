import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  answerMarketRequest,
  countryOf,
  deleteAccountSettings,
  getCatalogueMarket,
  marketOf,
  setCatalogueMarket,
} from './settings'
import type { ProjectsDb } from '#/server/projects/store'

let db: ProjectsDb
const T0 = new Date('2026-11-30T10:00:00Z')
const URL = 'https://app.test/api/catalogue/market'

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
const send = async (
  req: Request,
  userId: string | null = 'ann',
  country: string | null = 'CZ',
) => {
  const response = await answerMarketRequest(req, { userId, db, country })
  return { status: response.status, json: (await response.json()) as unknown }
}

describe('the visitor’s country', () => {
  it('is Cloudflare’s `cf.country`, else its header', () => {
    const withCf = Object.assign(new Request(URL), { cf: { country: 'SK' } })
    expect(countryOf(withCf)).toBe('SK')
    expect(
      countryOf(new Request(URL, { headers: { 'cf-ipcountry': 'CZ' } })),
    ).toBe('CZ')
    expect(countryOf(new Request(URL))).toBeNull()
  })
})

describe('the market of a country', () => {
  it('Slovakia is SK, anything else CZ', () => {
    expect(marketOf('SK')).toBe('sk')
    expect(marketOf('CZ')).toBe('cz')
    expect(marketOf('DE')).toBe('cz')
    expect(marketOf(null)).toBe('cz')
    expect(marketOf(undefined)).toBe('cz')
  })
})

describe('the account settings store', () => {
  it('none, then stored, then changed, then deleted', async () => {
    expect(await getCatalogueMarket(db, 'ann')).toBeNull()
    await setCatalogueMarket(db, 'ann', 'sk', T0)
    expect(await getCatalogueMarket(db, 'ann')).toBe('sk')
    await setCatalogueMarket(db, 'ann', 'cz', T0)
    expect(await getCatalogueMarket(db, 'ann')).toBe('cz')
    expect(await getCatalogueMarket(db, 'bob')).toBeNull()
    await deleteAccountSettings(db, 'ann')
    expect(await getCatalogueMarket(db, 'ann')).toBeNull()
  })
})

describe('answerMarketRequest', () => {
  it('reads, writes and deletes the account’s market', async () => {
    expect(await send(request('GET'))).toEqual({
      status: 200,
      json: { status: 'ok', market: null, visitorMarket: 'cz' },
    })
    expect(
      await send(request('PUT', { body: JSON.stringify({ market: 'sk' }) })),
    ).toEqual({ status: 200, json: { status: 'ok', market: 'sk' } })
    expect((await send(request('GET'))).json).toEqual({
      status: 'ok',
      market: 'sk',
      visitorMarket: 'cz',
    })
    expect((await send(request('DELETE'))).status).toBe(200)
    expect(await getCatalogueMarket(db, 'ann')).toBeNull()
  })

  it('tells the market of the visitor’s country, for an account that chose none', async () => {
    expect((await send(request('GET'), 'ann', 'SK')).json).toEqual({
      status: 'ok',
      market: null,
      visitorMarket: 'sk',
    })
    expect((await send(request('GET'), 'ann', null)).json).toMatchObject({
      visitorMarket: 'cz',
    })
  })

  it('refuses the signed out, another account, another site and a bad body', async () => {
    expect((await send(request('GET'), null)).status).toBe(401)
    expect((await send(request('GET', { owner: 'bob' }))).status).toBe(409)
    expect(
      (
        await send(
          request('PUT', {
            body: JSON.stringify({ market: 'sk' }),
            origin: 'https://evil.test',
          }),
        )
      ).status,
    ).toBe(403)
    expect(
      (await send(request('PUT', { body: JSON.stringify({ market: 'de' }) })))
        .status,
    ).toBe(400)
    expect((await send(request('PUT', { body: 'x'.repeat(200) }))).status).toBe(
      413,
    )
    expect(await getCatalogueMarket(db, 'ann')).toBeNull()
  })
})

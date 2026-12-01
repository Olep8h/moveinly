// The catalogue's market an account chose (`account_settings`), and the market of a visitor's
// country when it has chosen none: Slovakia is SK, everything else CZ (decision of 2026-11-29).
// Over HTTP: `/api/catalogue/market` reads, writes and deletes it, like `/api/taste`.
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { accountSettings } from '#/db/schema'
import { readUpTo } from '#/server/images/api'
import type { ProjectsDb } from '#/server/projects/store'
import type { Market } from './types'

/** `{ "market": "sk" }` is under 30 bytes. */
export const MAX_MARKET_BODY_BYTES = 100

const marketSchema = z.enum(['cz', 'sk'])
const bodySchema = z.strictObject({ market: marketSchema })

/** The market of a visitor's country (Cloudflare's two-letter code). */
export function marketOf(country: string | null | undefined): Market {
  return country?.toUpperCase() === 'SK' ? 'sk' : 'cz'
}

/** The visitor's country: Cloudflare's `request.cf`, or its header. */
export function countryOf(request: Request): string | null {
  const cf = (request as Request & { cf?: { country?: unknown } }).cf
  return typeof cf?.country === 'string'
    ? cf.country
    : request.headers.get('cf-ipcountry')
}

export async function getCatalogueMarket(
  db: ProjectsDb,
  ownerId: string,
): Promise<Market | null> {
  const rows = await db
    .select({ market: accountSettings.catalogueMarket })
    .from(accountSettings)
    .where(eq(accountSettings.ownerId, ownerId))
  const parsed = marketSchema.safeParse(rows.at(0)?.market)
  return parsed.success ? parsed.data : null
}

export async function setCatalogueMarket(
  db: ProjectsDb,
  ownerId: string,
  market: Market,
  now: Date,
): Promise<void> {
  await db
    .insert(accountSettings)
    .values({ ownerId, catalogueMarket: market, updatedAt: now })
    .onConflictDoUpdate({
      target: accountSettings.ownerId,
      set: { catalogueMarket: market, updatedAt: now },
    })
}

export async function deleteAccountSettings(
  db: ProjectsDb,
  ownerId: string,
): Promise<void> {
  await db.delete(accountSettings).where(eq(accountSettings.ownerId, ownerId))
}

const answer = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
const refuse = (status: number, name: string) =>
  answer(status, { status: name })

export async function answerMarketRequest(
  request: Request,
  context: {
    userId: string | null
    db: ProjectsDb | null
    /** The visitor's country (Cloudflare): a reading also says its market, for an account that chose none. */
    country: string | null
  },
): Promise<Response> {
  const { userId, db } = context
  if (userId === null || userId === '') return refuse(401, 'signed-out')
  if (request.headers.get('x-owner-id') !== userId)
    return refuse(409, 'other-user')
  if (db === null) return refuse(503, 'unavailable')
  const isWrite = request.method === 'PUT' || request.method === 'DELETE'
  // Only the app's own pages write: a session cookie alone is not enough.
  if (isWrite && request.headers.get('origin') !== new URL(request.url).origin)
    return refuse(403, 'forbidden')
  try {
    if (request.method === 'GET')
      return answer(200, {
        status: 'ok',
        market: await getCatalogueMarket(db, userId),
        visitorMarket: marketOf(context.country),
      })
    if (request.method === 'DELETE') {
      await deleteAccountSettings(db, userId)
      return answer(200, { status: 'ok', market: null })
    }
    if (request.method !== 'PUT') return refuse(405, 'invalid')
    if (
      Number(request.headers.get('content-length') ?? 0) > MAX_MARKET_BODY_BYTES
    )
      return refuse(413, 'too-large')
    const data = await readUpTo(request, MAX_MARKET_BODY_BYTES)
    if (data === null) return refuse(413, 'too-large')
    let json: unknown
    try {
      json = JSON.parse(new TextDecoder().decode(data))
    } catch {
      return refuse(400, 'invalid')
    }
    const body = bodySchema.safeParse(json)
    if (!body.success) return refuse(400, 'invalid')
    await setCatalogueMarket(db, userId, body.data.market, new Date())
    return answer(200, { status: 'ok', market: body.data.market })
  } catch {
    // A failing database is "not now"; its message (hosts, queries) stays here.
    return refuse(503, 'unavailable')
  }
}

// The catalogue search over HTTP (`POST /api/catalogue`), for a signed-in person: the browser
// names the account it works for in `x-owner-id`, as for `/api/taste`. The market is the query's,
// else the account's choice, else the visitor's country. Answers carry what a card shows and the
// partner link; at most 60 searches a minute per account. Never cached.
import { matchesStyle } from '#/domain'
import { readUpTo } from '#/server/images/api'
import { getTaste } from '#/server/taste/store'
import { affiliateUrl, deeplinkTemplates } from './affiliate'
import { SearchRefused, searchProducts, searchQuerySchema } from './search'
import { getCatalogueMarket, marketOf } from './settings'
import type { RateLimiter } from '#/server/products/guard'
import type { CatalogueCard, SearchResult } from './search'
import type { ProjectsDb } from '#/server/projects/store'

export const MAX_CATALOGUE_BODY_BYTES = 4000

export const answer = (status: number, body: Record<string, unknown>) =>
  Response.json(body, {
    status,
    headers: { 'cache-control': 'no-store' },
  })
export const refuse = (status: number, name: string) =>
  answer(status, { status: name })

export async function answerCatalogueRequest(
  request: Request,
  context: {
    userId: string | null
    db: ProjectsDb | null
    deeplinks: string | undefined
    /** The visitor's country (Cloudflare), for the market when the account chose none. */
    country: string | null
    /** `CATALOGUE_LIMITER`, or null where there is none (tests). */
    limiter: RateLimiter | null
  },
): Promise<Response> {
  const { userId, db } = context
  if (userId === null || userId === '') return refuse(401, 'signed-out')
  if (request.headers.get('x-owner-id') !== userId)
    return refuse(409, 'other-user')
  if (request.method !== 'POST') return refuse(405, 'invalid')
  if (db === null) return refuse(503, 'unavailable')
  if (
    context.limiter &&
    !(await context.limiter.limit({ key: userId })).success
  )
    return refuse(429, 'too-many')
  if (
    Number(request.headers.get('content-length') ?? 0) >
    MAX_CATALOGUE_BODY_BYTES
  )
    return refuse(413, 'too-large')
  const data = await readUpTo(request, MAX_CATALOGUE_BODY_BYTES)
  if (data === null) return refuse(413, 'too-large')
  let json: unknown
  try {
    json = JSON.parse(new TextDecoder().decode(data))
  } catch {
    return refuse(400, 'invalid')
  }
  const query = searchQuerySchema.safeParse(json)
  if (!query.success) return refuse(400, 'invalid')
  try {
    const market =
      query.data.market ??
      (await getCatalogueMarket(db, userId)) ??
      marketOf(context.country)
    const taste = await getTaste(db, userId)
    const profile = taste?.profile ?? null
    const { results, nextCursor } = await searchProducts(
      db,
      { ...query.data, market },
      profile,
    )
    const templates = deeplinkTemplates(context.deeplinks)
    return answer(200, {
      status: 'ok',
      market,
      results: results.map((result) => ({
        ...cardOf(result),
        matchesStyle: profile !== null && matchesStyle(profile, result.score),
        score: tasteNumber(result.score, profile !== null),
        affiliateUrl: affiliateUrl(result.url, result.shop, templates),
      })),
      nextCursor,
    })
  } catch (error) {
    if (error instanceof SearchRefused) return refuse(400, 'invalid')
    // A failing database is "not now"; its message (hosts, queries) stays here.
    return refuse(503, 'unavailable')
  }
}

/**
 * The taste match a card carries (room budget, O4): 0-1 rounded to two places, so the room's
 * set can weigh it; null without a profile, where every product scores the same.
 */
export function tasteNumber(
  score: number | null,
  hasProfile: boolean,
): number | null {
  if (!hasProfile || score === null || !Number.isFinite(score)) return null
  return Math.round(Math.min(1, Math.max(0, score)) * 100) / 100
}

/** What a card shows: the result without what it was sorted by (`matchesStyle` and `score` are added beside it). */
function cardOf(result: SearchResult): CatalogueCard {
  const { tags: _tags, score: _score, ...card } = result
  return card
}

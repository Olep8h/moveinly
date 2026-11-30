// The catalogue search over HTTP (`POST /api/catalogue`), for a signed-in person: the browser
// names the account it works for in `x-owner-id`, as for `/api/taste`. Results are sorted by
// that account's taste profile and carry the partner link. Never cached.
import { readUpTo } from '#/server/images/api'
import { getTaste } from '#/server/taste/store'
import { affiliateUrl, deeplinkTemplates } from './affiliate'
import { searchProducts, searchQuerySchema } from './search'
import type { ProjectsDb } from '#/server/projects/store'

export const MAX_CATALOGUE_BODY_BYTES = 4000

const answer = (status: number, body: Record<string, unknown>) =>
  Response.json(body, {
    status,
    headers: { 'cache-control': 'no-store' },
  })
const refuse = (status: number, name: string) =>
  answer(status, { status: name })

export async function answerCatalogueRequest(
  request: Request,
  context: {
    userId: string | null
    db: ProjectsDb | null
    deeplinks: string | undefined
  },
): Promise<Response> {
  const { userId, db } = context
  if (userId === null || userId === '') return refuse(401, 'signed-out')
  if (request.headers.get('x-owner-id') !== userId)
    return refuse(409, 'other-user')
  if (request.method !== 'POST') return refuse(405, 'invalid')
  if (db === null) return refuse(503, 'unavailable')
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
    const taste = await getTaste(db, userId)
    const { results, nextCursor } = await searchProducts(
      db,
      { ...query.data, market: query.data.market ?? 'cz' },
      taste?.profile ?? null,
    )
    const templates = deeplinkTemplates(context.deeplinks)
    return answer(200, {
      status: 'ok',
      results: results.map((result) => ({
        ...result,
        affiliateUrl: affiliateUrl(result.url, result.shop, templates),
      })),
      nextCursor,
    })
  } catch {
    // A failing database is "not now"; its message (hosts, queries) stays here.
    return refuse(503, 'unavailable')
  }
}

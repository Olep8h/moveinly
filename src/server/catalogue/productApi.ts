// One catalogue product over HTTP (`GET /api/catalogue/product?id=<id>`), for the product view:
// signed in, the account named in `x-owner-id`, the search's rate limit. A bad id is refused
// before the database is asked; a product no longer in the catalogue is 404. Never cached.
import { z } from 'zod'
import { PRODUCT_ID, matchesStyle, styleMatchParts } from '#/domain'
import { getTaste } from '#/server/taste/store'
import { affiliateUrl, deeplinkTemplates } from './affiliate'
import { answer, refuse } from './api'
import { getProductDetail } from './productDetail'
import type { RateLimiter } from '#/server/products/guard'
import type { ProjectsDb } from '#/server/projects/store'

const idSchema = z.string().max(200).regex(PRODUCT_ID)

export async function answerProductRequest(
  request: Request,
  context: {
    userId: string | null
    db: ProjectsDb | null
    deeplinks: string | undefined
    /** `CATALOGUE_LIMITER`, or null where there is none (tests). */
    limiter: RateLimiter | null
  },
): Promise<Response> {
  const { userId, db } = context
  if (userId === null || userId === '') return refuse(401, 'signed-out')
  if (request.headers.get('x-owner-id') !== userId)
    return refuse(409, 'other-user')
  if (request.method !== 'GET') return refuse(405, 'invalid')
  if (db === null) return refuse(503, 'unavailable')
  if (
    context.limiter &&
    !(await context.limiter.limit({ key: userId })).success
  )
    return refuse(429, 'too-many')
  const id = idSchema.safeParse(new URL(request.url).searchParams.get('id'))
  if (!id.success) return refuse(400, 'invalid')
  try {
    const profile = (await getTaste(db, userId))?.profile ?? null
    const found = await getProductDetail(db, id.data, profile)
    if (found === null) return refuse(404, 'not-found')
    const templates = deeplinkTemplates(context.deeplinks)
    const { score, ...product } = found.product
    const matches = profile !== null && matchesStyle(profile, score)
    // The style vector is what the server sorted by, not something the view shows.
    const { styleVector: _styleVector, ...tags } = product.tags
    return answer(200, {
      status: 'ok',
      product: {
        ...product,
        tags,
        matchesStyle: matches,
        styleMatch:
          profile !== null && matches
            ? styleMatchParts(profile, product.tags)
            : null,
        affiliateUrl: affiliateUrl(product.url, product.shop, templates),
      },
      variants: found.variants.map(({ score: variantScore, ...variant }) => ({
        ...variant,
        matchesStyle: profile !== null && matchesStyle(profile, variantScore),
        affiliateUrl: affiliateUrl(variant.url, variant.shop, templates),
      })),
    })
  } catch {
    // A failing database is "not now"; its message (hosts, queries) stays here.
    return refuse(503, 'unavailable')
  }
}

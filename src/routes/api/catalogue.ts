import { createFileRoute } from '@tanstack/react-router'
import { env } from 'cloudflare:workers'
import { userIdFromCookies } from '#/server/auth'
import { answerCatalogueRequest } from '#/server/catalogue/api'
import { countryOf } from '#/server/catalogue/settings'
import { getDb } from '#/server/db'
import { limiterOf } from '#/server/products/guard'

const handle = async (request: Request) =>
  answerCatalogueRequest(request, {
    userId: await userIdFromCookies(request.headers.get('cookie')),
    db: getDb(),
    deeplinks:
      typeof env.EHUB_DEEPLINKS === 'string' ? env.EHUB_DEEPLINKS : undefined,
    country: countryOf(request),
    limiter: limiterOf(env.CATALOGUE_LIMITER),
  })

/** Search the catalogue of partner shops, for the signed-in account. */
export const Route = createFileRoute('/api/catalogue')({
  server: {
    handlers: {
      POST: ({ request }) => handle(request),
      GET: ({ request }) => handle(request),
    },
  },
})

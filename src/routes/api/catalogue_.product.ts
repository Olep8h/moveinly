import { createFileRoute } from '@tanstack/react-router'
import { env } from 'cloudflare:workers'
import { userIdFromCookies } from '#/server/auth'
import { answerProductRequest } from '#/server/catalogue/productApi'
import { getDb } from '#/server/db'
import { limiterOf } from '#/server/products/guard'

const handle = async (request: Request) =>
  answerProductRequest(request, {
    userId: await userIdFromCookies(request.headers.get('cookie')),
    db: getDb(),
    deeplinks:
      typeof env.EHUB_DEEPLINKS === 'string' ? env.EHUB_DEEPLINKS : undefined,
    limiter: limiterOf(env.CATALOGUE_LIMITER),
  })

/** One product of the catalogue with the variants of its group, for the signed-in account. */
export const Route = createFileRoute('/api/catalogue_/product')({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
    },
  },
})

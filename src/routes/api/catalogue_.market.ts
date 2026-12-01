import { createFileRoute } from '@tanstack/react-router'
import { userIdFromCookies } from '#/server/auth'
import { answerMarketRequest, countryOf } from '#/server/catalogue/settings'
import { getDb } from '#/server/db'

const handle = async (request: Request) =>
  answerMarketRequest(request, {
    userId: await userIdFromCookies(request.headers.get('cookie')),
    db: getDb(),
    country: countryOf(request),
  })

/** The catalogue's market the signed-in account chose (and the visitor's): read it, choose one, forget it. */
export const Route = createFileRoute('/api/catalogue_/market')({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      PUT: ({ request }) => handle(request),
      DELETE: ({ request }) => handle(request),
    },
  },
})

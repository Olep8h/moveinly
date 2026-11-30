import { createFileRoute } from '@tanstack/react-router'
import { userIdFromCookies } from '#/server/auth'
import { answerMarketRequest } from '#/server/catalogue/settings'
import { getDb } from '#/server/db'

const handle = async (request: Request) =>
  answerMarketRequest(request, {
    userId: await userIdFromCookies(request.headers.get('cookie')),
    db: getDb(),
  })

/** The catalogue's market the signed-in account chose: read it, choose one, forget it. */
export const Route = createFileRoute('/api/catalogue_/market')({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      PUT: ({ request }) => handle(request),
      DELETE: ({ request }) => handle(request),
    },
  },
})

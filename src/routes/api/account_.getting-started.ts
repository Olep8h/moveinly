import { createFileRoute } from '@tanstack/react-router'
import { userIdFromCookies } from '#/server/auth'
import { answerGettingStartedRequest } from '#/server/account/gettingStarted'
import { getDb } from '#/server/db'

const handle = async (request: Request) =>
  answerGettingStartedRequest(request, {
    userId: await userIdFromCookies(request.headers.get('cookie')),
    db: getDb(),
  })

/** The "Getting started" list's flags of the signed-in account: read them, turn one on. */
export const Route = createFileRoute('/api/account_/getting-started')({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      PUT: ({ request }) => handle(request),
    },
  },
})

import { createFileRoute } from '@tanstack/react-router'
import { userIdFromCookies } from '#/server/auth'
import { getDb } from '#/server/db'
import { answerTasteRequest } from '#/server/taste/api'

const handle = async (request: Request) =>
  answerTasteRequest(request, {
    userId: await userIdFromCookies(request.headers.get('cookie')),
    db: getDb(),
  })

/** The taste profile of the signed-in account: read it, store new quiz answers, delete it. */
export const Route = createFileRoute('/api/taste')({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      PUT: ({ request }) => handle(request),
      DELETE: ({ request }) => handle(request),
    },
  },
})

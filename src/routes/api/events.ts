import { createFileRoute } from '@tanstack/react-router'
import { env } from 'cloudflare:workers'
import { userIdFromCookies } from '#/server/auth'
import { getDb } from '#/server/db'
import { answerEventRequest } from '#/server/events/api'
import { limiterOf } from '#/server/products/guard'

const handle = async (request: Request) =>
  answerEventRequest(request, {
    userId: await userIdFromCookies(request.headers.get('cookie')),
    db: getDb(),
    limiter: limiterOf(env.EVENTS_LIMITER),
  })

/** A step of the funnel the signed-in account did (POST), or all of its events removed (DELETE). */
export const Route = createFileRoute('/api/events')({
  server: {
    handlers: {
      POST: ({ request }) => handle(request),
      DELETE: ({ request }) => handle(request),
    },
  },
})

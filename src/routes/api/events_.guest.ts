import { createFileRoute } from '@tanstack/react-router'
import { env } from 'cloudflare:workers'
import { answerGuestEvents } from '#/server/events/guestApi'
import { guestCounterOf } from '#/server/events/guestCounts'
import { limiterOf } from '#/server/products/guard'

/** The steps of a visit without an account: counted, with nothing about who it was. */
export const Route = createFileRoute('/api/events_/guest')({
  server: {
    handlers: {
      POST: ({ request }) =>
        answerGuestEvents(request, {
          counter: guestCounterOf(env.GUEST_COUNTS),
          limiter: limiterOf(env.GUEST_EVENTS_LIMITER),
        }),
    },
  },
})

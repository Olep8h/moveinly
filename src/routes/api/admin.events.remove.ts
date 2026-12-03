import { createFileRoute } from '@tanstack/react-router'
import { answerEventsRemoval } from '#/server/admin/api'
import { adminContextOf } from '#/server/admin/context'

/** The owner removes one account's funnel events (`{ ownerId }`); "not found" to anyone else. */
export const Route = createFileRoute('/api/admin/events/remove')({
  server: {
    handlers: {
      POST: async ({ request }) =>
        answerEventsRemoval(request, await adminContextOf(request)),
    },
  },
})

import { createFileRoute } from '@tanstack/react-router'
import { answerFeedbackDone } from '#/server/admin/api'
import { adminContextOf } from '#/server/admin/context'

/** The owner marks a message done; "not found" to anyone else. */
export const Route = createFileRoute('/api/admin/feedback_/$id/done')({
  server: {
    handlers: {
      POST: async ({ request, params }) =>
        answerFeedbackDone(request, params.id, await adminContextOf(request)),
    },
  },
})

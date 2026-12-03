import { createFileRoute } from '@tanstack/react-router'
import { answerFeedbackScreenshot } from '#/server/admin/api'
import { adminContextOf } from '#/server/admin/context'

/** A message's screenshot, for the owner only; "not found" to anyone else. */
export const Route = createFileRoute('/api/admin/feedback_/$id/screenshot')({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        answerFeedbackScreenshot(params.id, await adminContextOf(request)),
    },
  },
})

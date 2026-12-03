import { createFileRoute } from '@tanstack/react-router'
import { answerFeedbackContext } from '#/server/feedback/api'

/** What the feedback form preselects: the visitor's country, as Cloudflare sees it. */
export const Route = createFileRoute('/api/feedback_/context')({
  server: {
    handlers: {
      GET: ({ request }) => answerFeedbackContext(request),
    },
  },
})

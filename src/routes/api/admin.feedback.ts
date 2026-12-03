import { createFileRoute } from '@tanstack/react-router'
import { answerFeedbackList } from '#/server/admin/api'
import { adminContextOf } from '#/server/admin/context'

/** The owner's feedback list (`?topic=&country=&state=`); "not found" to anyone else. */
export const Route = createFileRoute('/api/admin/feedback')({
  server: {
    handlers: {
      GET: async ({ request }) =>
        answerFeedbackList(request, await adminContextOf(request)),
    },
  },
})

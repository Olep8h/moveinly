import { createFileRoute } from '@tanstack/react-router'
import { adminContextOf } from '#/server/admin/context'
import { answerAiRequestList } from '#/server/aiAccess/adminApi'

/** The owner's list of access requests (`?state=`), the month's spend; "not found" to anyone else. */
export const Route = createFileRoute('/api/admin/ai-requests')({
  server: {
    handlers: {
      GET: async ({ request }) =>
        answerAiRequestList(request, await adminContextOf(request)),
    },
  },
})

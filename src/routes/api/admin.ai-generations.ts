import { createFileRoute } from '@tanstack/react-router'
import { adminContextOf } from '#/server/admin/context'
import { answerAttemptList } from '#/server/planDrafts/adminApi'

/** The owner's log of attempts at "Plan from a picture" (`?owner=`); "not found" to anyone else. */
export const Route = createFileRoute('/api/admin/ai-generations')({
  server: {
    handlers: {
      GET: async ({ request }) =>
        answerAttemptList(request, await adminContextOf(request)),
    },
  },
})

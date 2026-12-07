import { createFileRoute } from '@tanstack/react-router'
import { adminContextOf } from '#/server/admin/context'
import { answerAttemptResult } from '#/server/planDrafts/adminApi'
import { planDraftRuns } from '#/server/planDrafts/context'

/** An attempt's answer while its object keeps it, for the owner only; "not found" to anyone else. */
export const Route = createFileRoute('/api/admin/ai-generations_/$id/result')({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        answerAttemptResult(
          params.id,
          await adminContextOf(request),
          planDraftRuns(),
        ),
    },
  },
})

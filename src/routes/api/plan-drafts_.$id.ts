import { createFileRoute } from '@tanstack/react-router'
import { answerPlanDraftsRequest } from '#/server/planDrafts/api'
import { planDraftsContextOf } from '#/server/planDrafts/context'

/** One generation of "Plan from a picture": its progress, then its draft or why there is none. */
export const Route = createFileRoute('/api/plan-drafts_/$id')({
  server: {
    handlers: {
      GET: async ({ request, params }) =>
        answerPlanDraftsRequest(
          request,
          await planDraftsContextOf(request),
          params.id,
        ),
    },
  },
})

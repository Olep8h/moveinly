import { createFileRoute } from '@tanstack/react-router'
import { answerPlanDraftsRequest } from '#/server/planDrafts/api'
import { planDraftsContextOf } from '#/server/planDrafts/context'

const handle = async (request: Request) =>
  answerPlanDraftsRequest(request, await planDraftsContextOf(request))

/** "Plan from a picture": start a generation (POST), or list the account's of the last 30 days (GET). */
export const Route = createFileRoute('/api/plan-drafts')({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: ({ request }) => handle(request),
    },
  },
})

import { createFileRoute } from '@tanstack/react-router'
import { adminContextOf } from '#/server/admin/context'
import { answerAiRequestAction } from '#/server/aiAccess/adminApi'

/** The owner approves, rejects, adds attempts or revokes; "not found" to anyone else. */
export const Route = createFileRoute('/api/admin/ai-requests_/$ownerId/$action')(
  {
    server: {
      handlers: {
        POST: async ({ request, params }) =>
          answerAiRequestAction(
            request,
            params.ownerId,
            params.action,
            await adminContextOf(request),
          ),
      },
    },
  },
)

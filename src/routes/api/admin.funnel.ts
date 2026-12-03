import { createFileRoute } from '@tanstack/react-router'
import { answerFunnel } from '#/server/admin/api'
import { adminContextOf } from '#/server/admin/context'

/** The weekly funnel for the owner; "not found" to anyone else. */
export const Route = createFileRoute('/api/admin/funnel')({
  server: {
    handlers: {
      GET: async ({ request }) => answerFunnel(await adminContextOf(request)),
    },
  },
})

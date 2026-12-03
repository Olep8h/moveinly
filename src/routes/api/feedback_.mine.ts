import { createFileRoute } from '@tanstack/react-router'
import { userIdFromCookies } from '#/server/auth'
import { getDb } from '#/server/db'
import { answerFeedbackRemoval } from '#/server/feedback/removal'
import { imageStorage } from '#/server/images/storage'

/** The signed-in account's own messages and their screenshots go (closing the account). */
export const Route = createFileRoute('/api/feedback_/mine')({
  server: {
    handlers: {
      DELETE: async ({ request }) =>
        answerFeedbackRemoval(request, {
          userId: await userIdFromCookies(request.headers.get('cookie')),
          db: getDb(),
          storage: imageStorage(),
        }),
    },
  },
})

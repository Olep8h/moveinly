import { createFileRoute } from '@tanstack/react-router'
import { env, waitUntil } from 'cloudflare:workers'
import { userIdFromCookies } from '#/server/auth'
import { getDb } from '#/server/db'
import { answerFeedbackRequest } from '#/server/feedback/api'
import { imageStorage } from '#/server/images/storage'
import { limiterOf } from '#/server/products/guard'
import { checkTurnstile } from '#/server/turnstile'

const handle = async (request: Request) =>
  answerFeedbackRequest(request, {
    userId: await userIdFromCookies(request.headers.get('cookie')),
    db: getDb(),
    storage: imageStorage(),
    limiter: limiterOf(env.FEEDBACK_LIMITER),
    checkPerson: checkTurnstile,
    // No mail yet: telling the owner through Resend comes with `notifyOwner`
    // (src/server/feedback/notify.ts, Task 6 of docs/superpowers/plans/2026-12-03-first-users.md).
    notify: () => Promise.resolve(),
    waitUntil,
  })

/** A message from the feedback form: from the signed-in account, or from a guest who passed Turnstile. */
export const Route = createFileRoute('/api/feedback')({
  server: {
    handlers: {
      POST: ({ request }) => handle(request),
    },
  },
})

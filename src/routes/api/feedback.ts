import { createFileRoute } from '@tanstack/react-router'
import { env, waitUntil } from 'cloudflare:workers'
import { userIdFromCookies } from '#/server/auth'
import { getDb } from '#/server/db'
import { siteSettings } from '#/server/site'
import { answerFeedbackRequest } from '#/server/feedback/api'
import { notifyOwner } from '#/server/feedback/notify'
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
    // A mail to the owner through Resend; without the two Worker secrets nothing is sent.
    notify: (row) =>
      notifyOwner(row, {
        apiKey: secretOf(env.RESEND_API_KEY),
        to: secretOf(env.FEEDBACK_NOTIFY_TO),
        fetch: (input, init) => fetch(input, init),
        from: siteSettings().mailFrom,
        origin: siteSettings().appOrigin,
      }),
    waitUntil,
  })

const secretOf = (value: unknown) => (typeof value === 'string' ? value : null)

/** A message from the feedback form: from the signed-in account, or from a guest who passed Turnstile. */
export const Route = createFileRoute('/api/feedback')({
  server: {
    handlers: {
      POST: ({ request }) => handle(request),
    },
  },
})

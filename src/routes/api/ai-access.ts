import { createFileRoute } from '@tanstack/react-router'
import { env, waitUntil } from 'cloudflare:workers'
import { userFromCookies } from '#/server/auth'
import { answerAiAccessRequest } from '#/server/aiAccess/api'
import { notifyAiRequest } from '#/server/aiAccess/notify'
import { getDb } from '#/server/db'
import { secretOf } from '#/server/mail/ownerMail'
import { planDraftRuns } from '#/server/planDrafts/context'
import { forgetDraftsOf } from '#/server/planDrafts/forget'

const handle = async (request: Request) =>
  answerAiAccessRequest(request, {
    user: await userFromCookies(request.headers.get('cookie')),
    db: getDb(),
    // A mail to the owner through Resend; without the two Worker secrets nothing is sent.
    notify: (access) =>
      notifyAiRequest(access, {
        apiKey: secretOf(env.RESEND_API_KEY),
        to: secretOf(env.FEEDBACK_NOTIFY_TO),
        fetch: (input, init) => fetch(input, init),
        origin: new URL(request.url).origin,
      }),
    waitUntil,
    // Each generation's object forgets its answer before the rows naming it go.
    forgetDrafts: (db, ownerId) => forgetDraftsOf(db, ownerId, planDraftRuns()),
  })

/** The signed-in account's access to "Plan from a picture (beta)": read it, ask for it, remove it. */
export const Route = createFileRoute('/api/ai-access')({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: ({ request }) => handle(request),
      DELETE: ({ request }) => handle(request),
    },
  },
})

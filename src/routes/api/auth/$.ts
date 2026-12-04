import { createFileRoute } from '@tanstack/react-router'
import { forwardToAuth } from '#/server/auth'
import { noteSignUp } from '#/server/events/signUp'

/** Everything about signing in goes to the auth service through the app's own address. */
export const Route = createFileRoute('/api/auth/$')({
  server: {
    handlers: {
      GET: ({ request, params }) => forwardToAuth(request, params._splat ?? ''),
      POST: ({ request, params }) =>
        forwardToAuth(request, params._splat ?? '', {
          onSignedUp: (userId) => noteSignUp(userId),
        }),
    },
  },
})

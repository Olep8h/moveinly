// What to do when the service says nobody while this browser remembers an account: the session
// ended without our sign-out (expired, revoked, signed out elsewhere). No dependencies: the root
// route sets it on every page.

type SessionEndedHandler = (ownerId: string) => Promise<void>

let handler: SessionEndedHandler = () => Promise.resolve()

/** Set once by the app (see `registerSessionEndedHandler`); tests set their own. */
export function setSessionEndedHandler(next: SessionEndedHandler) {
  handler = next
}

/** Runs the handler for the account whose session ended. */
export const sessionEnded = (ownerId: string) => handler(ownerId)

/**
 * Takes the account's projects out of this browser when its session ends (see
 * `handleSessionEnded`). Called once per page in the browser, by the root route, before anything
 * asks who is signed in. The projects' code is fetched only when it is needed.
 */
export function registerSessionEndedHandler(): void {
  setSessionEndedHandler(async (ownerId) => {
    const { handleSessionEnded } =
      await import('#/features/projects/cloud/sessionEnded')
    await handleSessionEnded(ownerId)
  })
}

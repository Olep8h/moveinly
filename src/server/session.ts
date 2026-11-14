/**
 * The id of the signed-in user of the current request, or null.
 *
 * Sign-in is not connected yet: it waits for the Neon project (the owner's decision of
 * 2026-11-14 is to try Neon's built-in auth first). Until then nobody is signed in, and every
 * request about an account's projects is answered "signed out". This is the one place that changes.
 */
export function currentUserId(): Promise<string | null> {
  return Promise.resolve(null)
}

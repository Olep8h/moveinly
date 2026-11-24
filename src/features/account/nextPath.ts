/** A path within the app is at most this long; anything longer is not one we made. */
const MAX_NEXT_LENGTH = 200
/** One leading slash (never two, never a backslash after it), then no spaces and no backslashes. */
const APP_PATH = /^\/(?![/\\])[^\s\\]*$/

/**
 * Where to go after signing in, from the `next` of `/account`: only a path of this app. Anything
 * that could lead to another site (`//host`, `/\host`, `https:`, `javascript:`) is null.
 */
export function safeNextPath(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > MAX_NEXT_LENGTH) return null
  return APP_PATH.test(value) ? value : null
}

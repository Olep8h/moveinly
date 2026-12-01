/**
 * A path within the app is at most this long; anything longer is not one we made. A filtered
 * catalogue's address runs to several hundred characters. The length only bounds the work: the
 * pattern is what keeps the way to other sites closed.
 */
const MAX_NEXT_LENGTH = 1000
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

/**
 * The account page's own address: `next` (a path already checked) and, when the sign-in was
 * started from a kept quiz result's buttons, the claim `keep=taste`. Google brings the browser
 * back to it, so both survive that trip.
 */
export function accountPath(next: string | null, keepTaste: boolean): string {
  const search = new URLSearchParams()
  if (next !== null) search.set('next', next)
  if (keepTaste) search.set('keep', 'taste')
  const text = search.toString()
  return text === '' ? '/account' : `/account?${text}`
}

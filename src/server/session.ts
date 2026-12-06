import { getRequestHeader } from '@tanstack/react-start/server'
import { userFromCookies, userIdFromCookies } from './auth'
import type { SessionUser } from './auth'

/**
 * The id of the signed-in user of the current request, or null. Asked of the auth service for
 * every request that touches an account: the app keeps no sessions of its own.
 */
export function currentUserId(): Promise<string | null> {
  return userIdFromCookies(getRequestHeader('cookie') ?? null)
}

/**
 * The signed-in user of the current request with the address the auth service names, from the
 * same answer `currentUserId` reads (null for an unconfirmed address too). The address is never
 * taken from the browser.
 */
export function currentUser(): Promise<SessionUser | null> {
  return userFromCookies(getRequestHeader('cookie') ?? null)
}

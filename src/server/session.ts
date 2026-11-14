import { getRequestHeader } from '@tanstack/react-start/server'
import { userIdFromCookies } from './auth'

/**
 * The id of the signed-in user of the current request, or null. Asked of the auth service for
 * every request that touches an account: the app keeps no sessions of its own.
 */
export function currentUserId(): Promise<string | null> {
  return userIdFromCookies(getRequestHeader('cookie') ?? null)
}

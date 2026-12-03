// The funnel's `returned`: a signed-in visit, once per tab session (a new tab, or the browser
// opened again, is a new visit), counted when a page first hears from the auth service that
// someone is signed in (`fetchSession`). The server keeps one a day per account.
import type { EventName } from './track'

/** The accounts this tab has counted a visit of (`sessionStorage`). */
export const RETURNED_KEY = 'moveinly:returned'

type TabStorage = Pick<Storage, 'getItem' | 'setItem'>

function countedIn(tab: TabStorage | null): string[] {
  try {
    const value: unknown = JSON.parse(tab?.getItem(RETURNED_KEY) ?? '[]')
    return Array.isArray(value)
      ? value.filter((id): id is string => typeof id === 'string')
      : []
  } catch {
    return []
  }
}

/**
 * Sends `returned` for `accountId` unless this tab already has. A tab that keeps nothing
 * (blocked storage) counts each page; the server still keeps one a day. Never throws.
 */
export function noteReturned(
  tab: TabStorage | null,
  accountId: string | null,
  send: (name: EventName) => void,
): void {
  if (accountId === null) return
  const counted = countedIn(tab)
  if (counted.includes(accountId)) return
  try {
    tab?.setItem(RETURNED_KEY, JSON.stringify([...counted, accountId]))
  } catch {
    // Not kept: counted again on the next page, and kept once a day by the server.
  }
  send('returned')
}

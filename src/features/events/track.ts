// The funnel's events from the browser (milestone "first users"): `track(name)` tells the server
// that the signed-in account did a step. Fire and forget: it never throws, never waits, and sends
// nothing for a guest (no account remembered in this browser). Only the name is sent, never any
// content of a plan. The server keeps the first time (or, for `DAILY_EVENTS`, once a day); this
// side only spares it repeats within one page.
import { rememberedAccount } from '#/features/account/rememberedAccount'
import { DAILY_EVENTS } from '#/server/events/names'
import type { EventName } from '#/server/events/names'

export type { EventName }

export interface TrackerDeps {
  fetch: (url: string, init: RequestInit) => Promise<Response>
  /** The id of the account this browser has signed in, or null. May throw (blocked storage). */
  account: () => string | null
  now: () => Date
}

export function createTracker(deps: TrackerDeps): (name: EventName) => void {
  /** What this page has sent, or is sending: by account and name, and the UTC day for a daily event. */
  const sent = new Set<string>()
  return (name) => {
    let key: string | null = null
    try {
      const owner = deps.account()
      if (owner === null || owner === '') return
      key = DAILY_EVENTS.has(name)
        ? `${owner}\n${name}\n${deps.now().toISOString().slice(0, 10)}`
        : `${owner}\n${name}`
      if (sent.has(key)) return
      sent.add(key)
      const sentKey = key
      // A request that did not get through may be made again by a later call.
      const forget = () => sent.delete(sentKey)
      deps
        .fetch('/api/events', {
          method: 'POST',
          // Sent even when the call is the last thing a page does (a shop link, an export).
          keepalive: true,
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json', 'x-owner-id': owner },
          body: JSON.stringify({ name }),
        })
        .then((response) => {
          if (!response.ok) forget()
        }, forget)
    } catch {
      // Counting a step is never worth breaking what the person is doing.
      if (key !== null) sent.delete(key)
    }
  }
}

/** The account this browser has signed in (remembered by the session's reading), or null. */
export function browserAccount(): string | null {
  if (typeof window === 'undefined') return null
  return rememberedAccount(window.localStorage)?.id ?? null
}

/** Notes a step of the funnel for the signed-in account (see `EVENT_NAMES`). */
export const track = createTracker({
  // Looked up at each call, so a page's own `fetch` (tests route it) is the one used.
  fetch: (url, init) => fetch(url, init),
  account: browserAccount,
  now: () => new Date(),
})

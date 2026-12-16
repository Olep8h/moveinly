// The visit's log in the browser (`visitLog.ts`): one per page, sent with `navigator.sendBeacon` when
// the page is hidden or left. `visibilitychange` is the last thing a phone tells a page; `pagehide`
// covers a browser that leaves without it.
import { rememberedAccount } from '#/features/account/rememberedAccount'
import { getLocale } from '#/paraglide/runtime'
import { ACCOUNT_URL, createVisitLog } from './visitLog'
import type { EventName } from '#/server/events/names'

export type { EventName }

/** How long a sign-out waits for the last events to go, ms. */
const LAST_EVENTS_MS = 2000

function browserAccount(): string | null {
  if (typeof window === 'undefined') return null
  return rememberedAccount(window.localStorage)?.id ?? null
}

/** A page the browser only prepared, never seen: its steps are nobody's. */
const isPrerendering = () =>
  (document as Document & { prerendering?: boolean }).prerendering === true

const visit = createVisitLog({
  send: (url, body) => navigator.sendBeacon(url, body),
  account: browserAccount,
  locale: getLocale,
  now: () => new Date(),
})

if (typeof window !== 'undefined') {
  const leave = () => {
    if (!isPrerendering()) visit.flush()
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') leave()
  })
  window.addEventListener('pagehide', leave)
}

/** Notes a step of the funnel for the signed-in account (see `EVENT_NAMES`). */
export const track = visit.track

/** Notes a step of a visit without an account (see `GUEST_STEPS`). */
export const noteStep = visit.noteStep

/**
 * Sends the account's last events before it signs out: after that the server would not take them.
 * Never rejects, and holds the sign-out for two seconds at most.
 */
export async function sendLastEvents(): Promise<void> {
  await Promise.allSettled(
    visit.takeAccount().map((body) =>
      fetch(ACCOUNT_URL, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body,
        signal: AbortSignal.timeout(LAST_EVENTS_MS),
      }),
    ),
  )
}

/** The account is being closed: what this page has not sent must not come after the removal. */
export const dropLastEvents = visit.dropAccount

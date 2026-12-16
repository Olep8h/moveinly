// What a visit did, for the funnel: the steps are kept in the page's memory and go to the server in
// one request when the visitor leaves (owner, 2026-12-16: the free plan's 100 000 requests a day are
// for the whole site), not one per step. Two kinds: an account's events (`track`), and the steps
// of a visit without an account (`noteStep`), which carry nothing about who it was. Nothing is
// read from or kept on the device for the second kind. It never throws and never waits.
import { DAILY_EVENTS } from '#/server/events/names'
import { GUEST_STEP_KEYS, stepKey } from '#/server/events/guestSteps'
import type { EventName } from '#/server/events/names'
import type {
  GuestLocale,
  GuestStepDetail,
  GuestStepName,
} from '#/server/events/guestSteps'

export const ACCOUNT_URL = '/api/events'
export const GUEST_URL = '/api/events/guest'

export interface VisitLogDeps {
  /** Hands a body over to be sent whatever becomes of the page; false when it was not taken. */
  send: (url: string, body: string) => boolean
  /** The id of the account this browser has signed in, or null. May throw (blocked storage). */
  account: () => string | null
  /** The language of the page. */
  locale: () => GuestLocale
  now: () => Date
}

export interface VisitLog {
  /** A step of the signed-in account: once a page, or once a UTC day for a daily one. */
  track: (name: EventName) => void
  /** A step of a visit without an account, once a page; nothing once somebody is signed in. */
  noteStep: <TName extends GuestStepName>(
    name: TName,
    detail?: GuestStepDetail<TName>,
  ) => void
  /** Sends what has not been sent yet: the visitor leaves, or may not come back. */
  flush: () => void
  /** Takes an account's unsent events out, as the body of a request: it is about to sign out. */
  takeAccount: () => string[]
  /** Lets an account's unsent events go: it is being closed. */
  dropAccount: () => void
}

export function createVisitLog(deps: VisitLogDeps): VisitLog {
  /** What this page has noted, sent or not: nothing is noted twice. */
  const noted = new Set<string>()
  const steps = new Set<string>()
  const events = new Map<string, Set<EventName>>()

  const accountBodies = () =>
    [...events].map(([ownerId, names]) =>
      JSON.stringify({ ownerId, names: [...names] }),
    )

  return {
    track(name) {
      try {
        const owner = deps.account()
        if (owner === null || owner === '') return
        const day = DAILY_EVENTS.has(name)
          ? deps.now().toISOString().slice(0, 10)
          : ''
        const key = [owner, name, day].join('\n')
        if (noted.has(key)) return
        noted.add(key)
        const names = events.get(owner) ?? new Set<EventName>()
        events.set(owner, names.add(name))
      } catch {
        // Counting a step is never worth breaking what the person is doing.
      }
    },
    noteStep(name, detail) {
      try {
        if (deps.account() !== null) return
        // With a detail, the step is counted under its name alone as well (see `GUEST_STEP_KEYS`).
        for (const key of [stepKey(name), stepKey(name, detail)]) {
          if (!GUEST_STEP_KEYS.has(key) || noted.has(key)) continue
          noted.add(key)
          steps.add(key)
        }
      } catch {
        // As above.
      }
    },
    flush() {
      try {
        if (steps.size > 0) {
          const body = JSON.stringify({
            locale: deps.locale(),
            steps: [...steps],
          })
          if (deps.send(GUEST_URL, body)) steps.clear()
        }
        const isSent = accountBodies().map((body) =>
          deps.send(ACCOUNT_URL, body),
        )
        if (isSent.every(Boolean)) events.clear()
      } catch {
        // As above.
      }
    },
    takeAccount() {
      const bodies = accountBodies()
      events.clear()
      return bodies
    },
    dropAccount: () => events.clear(),
  }
}

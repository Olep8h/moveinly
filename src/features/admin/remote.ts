// The owner's pages over the app's own server (`/api/admin/*`). Answers are checked with Zod. A
// "not found" from the list or the funnel means whoever is signed in is not the owner (any more).
import { z } from 'zod'
import { GUEST_LOCALES } from '#/server/events/guestSteps'
import { EVENT_NAMES } from '#/server/events/names'
import { FEEDBACK_TOPICS } from '#/server/feedback/schema'
import type { GuestWeekCount } from '#/server/events/guestStore'
import type { EventName } from '#/server/events/names'
import type { AdminFilter } from './adminSearch'

/** The server says there is nothing here: this account is not the owner's. */
export class AdminNotFoundError extends Error {
  constructor() {
    super('Not found')
    this.name = 'AdminNotFoundError'
  }
}

const feedbackSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  topic: z.enum(FEEDBACK_TOPICS),
  country: z.string().nullable(),
  shops: z.string().nullable(),
  message: z.string(),
  replyEmail: z.string().nullable(),
  fromAccount: z.boolean(),
  page: z.string(),
  locale: z.string(),
  viewportW: z.number(),
  viewportH: z.number(),
  dpr: z.number(),
  build: z.string(),
  hasScreenshot: z.boolean(),
  doneAt: z.string().nullable(),
})
export type AdminFeedback = z.infer<typeof feedbackSchema>

const listSchema = z.object({
  status: z.literal('ok'),
  feedback: z.array(feedbackSchema),
  /** The server lists at most this many. */
  limit: z.number(),
})

const funnelSchema = z.object({
  status: z.literal('ok'),
  weeks: z.array(
    z.object({ week: z.string(), counts: z.record(z.string(), z.number()) }),
  ),
  guests: z.array(
    z.object({
      week: z.string(),
      step: z.string(),
      locale: z.enum(GUEST_LOCALES),
      phone: z.boolean(),
      visits: z.number(),
    }),
  ),
})

export interface FunnelWeek {
  week: string
  counts: Record<EventName, number>
}

/** Accounts by week, and visits without an account by week, step, language and device. */
export interface Funnel {
  weeks: FunnelWeek[]
  guests: GuestWeekCount[]
}

async function ask(url: string, init: RequestInit = {}): Promise<unknown> {
  const response = await fetch(url, { credentials: 'same-origin', ...init })
  if (response.status === 404) throw new AdminNotFoundError()
  if (!response.ok) throw new Error(`The server answered ${response.status}`)
  return response.json()
}

export const feedbackListUrl = (filter: AdminFilter): string => {
  const query = new URLSearchParams({ state: filter.state })
  if (filter.topic !== undefined) query.set('topic', filter.topic)
  if (filter.country !== undefined) query.set('country', filter.country)
  return `/api/admin/feedback?${query}`
}

export interface FeedbackPage {
  rows: AdminFeedback[]
  /** True when the server's list stopped at its limit: older messages are not shown. */
  isFull: boolean
  limit: number
}

export async function fetchFeedback(
  filter: AdminFilter,
  signal?: AbortSignal,
): Promise<FeedbackPage> {
  const { feedback, limit } = listSchema.parse(
    await ask(feedbackListUrl(filter), { signal }),
  )
  return { rows: feedback, isFull: feedback.length >= limit, limit }
}

/** Marks one message done; rejects when the server did not. */
export async function markFeedbackDone(id: string): Promise<void> {
  const response = await fetch(
    `/api/admin/feedback/${encodeURIComponent(id)}/done`,
    { method: 'POST', credentials: 'same-origin' },
  )
  if (!response.ok) throw new Error(`The server answered ${response.status}`)
}

export async function fetchFunnel(signal?: AbortSignal): Promise<Funnel> {
  const { weeks, guests } = funnelSchema.parse(
    await ask('/api/admin/funnel', { signal }),
  )
  return {
    weeks: weeks.map(({ week, counts }) => ({
      week,
      counts: Object.fromEntries(
        EVENT_NAMES.map((name) => [name, counts[name] ?? 0]),
      ) as Record<EventName, number>,
    })),
    guests,
  }
}

/** Opens in a tab of its own: the server sends the image with its type, never cached. */
export const screenshotHref = (id: string): string =>
  `/api/admin/feedback/${encodeURIComponent(id)}/screenshot`

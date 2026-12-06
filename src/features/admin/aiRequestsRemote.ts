// The owner's access requests over the app's own server (`/api/admin/ai-requests`). Answers are
// checked with Zod; "not found" means whoever is signed in is not the owner (any more).
import { z } from 'zod'
import { AI_ACCESS_STATUSES } from '#/server/aiAccess/limits'
import { AdminNotFoundError } from './remote'
import type { AiRequestAction, AiRequestFilter } from '#/server/aiAccess/limits'

const requestSchema = z.object({
  ownerId: z.string(),
  email: z.string(),
  note: z.string().nullable(),
  state: z.enum(AI_ACCESS_STATUSES),
  granted: z.number(),
  used: z.number(),
  requestedAt: z.string(),
  decidedAt: z.string().nullable(),
})
export type AdminAiRequest = z.infer<typeof requestSchema>

const listSchema = z.object({
  status: z.literal('ok'),
  requests: z.array(requestSchema),
  limit: z.number(),
  spend: z.object({ microUsd: z.number(), capUsd: z.number() }),
  attemptsLeft: z.number(),
})

export interface AiRequestsPage {
  rows: AdminAiRequest[]
  /** Where the server's list stopped, when it did; else null. */
  limit: number | null
  /** This month's spend in millionths of a dollar, and our cap in dollars. */
  spend: { microUsd: number; capUsd: number }
  attemptsLeft: number
}

export const aiRequestsUrl = (filter: AiRequestFilter): string =>
  `/api/admin/ai-requests?${new URLSearchParams({ state: filter })}`

export async function fetchAiRequests(
  filter: AiRequestFilter,
  signal?: AbortSignal,
): Promise<AiRequestsPage> {
  const response = await fetch(aiRequestsUrl(filter), {
    credentials: 'same-origin',
    signal,
  })
  if (response.status === 404) throw new AdminNotFoundError()
  if (!response.ok) throw new Error(`The server answered ${response.status}`)
  const { requests, limit, spend, attemptsLeft } = listSchema.parse(
    await response.json(),
  )
  return {
    rows: requests,
    limit: requests.length >= limit ? limit : null,
    spend,
    attemptsLeft,
  }
}

export interface AiDecisionInput {
  ownerId: string
  action: AiRequestAction
  /** For approve and add. */
  count?: number
}

/** A decision as the page holds it: with the account's address, for the status line (not sent). */
export interface AiRowDecision extends AiDecisionInput {
  email: string
}

/** One decision of the owner; rejects when the server did not take it. */
export async function decideAiRequest(input: AiDecisionInput): Promise<void> {
  const response = await fetch(
    `/api/admin/ai-requests/${encodeURIComponent(input.ownerId)}/${input.action}`,
    {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(
        input.count === undefined ? {} : { count: input.count },
      ),
    },
  )
  if (!response.ok) throw new Error(`The server answered ${response.status}`)
}

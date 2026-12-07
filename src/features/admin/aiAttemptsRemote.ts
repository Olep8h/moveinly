// The owner's log of attempts at "Plan from a picture" over the app's own server
// (`/api/admin/ai-generations`). Answers are checked with Zod; "not found" means whoever is
// signed in is not the owner (any more).
import { z } from 'zod'
import { GENERATION_STATUSES } from '#/server/planDrafts/limits'
import { AdminNotFoundError } from './remote'

const attemptSchema = z.object({
  id: z.string(),
  /** Null once the account was closed. */
  ownerId: z.string().nullable(),
  email: z.string().nullable(),
  status: z.enum(GENERATION_STATUSES),
  costMicroUsd: z.number().nullable(),
  startedAt: z.string(),
  finishedAt: z.string().nullable(),
  rooms: z.number().nullable(),
  openings: z.number().nullable(),
  warnings: z.array(z.string()).nullable(),
  /** Why it did not end in a draft, as a code (`refusal`, `lost`...); null when it did. */
  error: z.string().nullable(),
  resultKept: z.boolean(),
})
export type AdminAttempt = z.infer<typeof attemptSchema>

const listSchema = z.object({
  status: z.literal('ok'),
  attempts: z.array(attemptSchema),
  limit: z.number(),
})

export interface AttemptsPage {
  rows: AdminAttempt[]
  /** Where the server's list stopped, when it did; else null. */
  limit: number | null
}

export const attemptsUrl = (owner: string | null): string =>
  owner === null
    ? '/api/admin/ai-generations'
    : `/api/admin/ai-generations?${new URLSearchParams({ owner })}`

/** Where an attempt's kept answer opens, as JSON. */
export const attemptResultUrl = (id: string): string =>
  `/api/admin/ai-generations/${encodeURIComponent(id)}/result`

export async function fetchAttempts(
  owner: string | null,
  signal?: AbortSignal,
): Promise<AttemptsPage> {
  const response = await fetch(attemptsUrl(owner), {
    credentials: 'same-origin',
    signal,
  })
  if (response.status === 404) throw new AdminNotFoundError()
  if (!response.ok) throw new Error(`The server answered ${response.status}`)
  const { attempts, limit } = listSchema.parse(await response.json())
  return { rows: attempts, limit: attempts.length >= limit ? limit : null }
}

// The signed-in account's access to "Plan from a picture (beta)" over the app's own server
// (`/api/ai-access`). Every request names the account it is for; answers are checked with Zod.
import { z } from 'zod'
import { AI_ACCESS_STATUSES } from '#/server/aiAccess/limits'

const accessSchema = z.object({
  state: z.enum(AI_ACCESS_STATUSES),
  granted: z.number().int().nonnegative(),
  used: z.number().int().nonnegative(),
  requestedAt: z.string(),
})
export type AiAccess = z.infer<typeof accessSchema>

const answerSchema = z.object({
  status: z.literal('ok'),
  access: accessSchema.nullable(),
})

const exportSchema = z.object({
  status: z.literal('ok'),
  record: z
    .object({
      email: z.string(),
      note: z.string().nullable(),
      state: z.enum(AI_ACCESS_STATUSES),
      granted: z.number(),
      used: z.number(),
      requestedAt: z.string(),
      decidedAt: z.string().nullable(),
      attempts: z.array(
        z.object({
          status: z.string(),
          model: z.string(),
          startedAt: z.string(),
          finishedAt: z.string().nullable(),
        }),
      ),
    })
    .nullable(),
})

/** The server answered, but not with the access: `status` says why (401: no confirmed account). */
export class AiAccessError extends Error {
  constructor(readonly status: number) {
    super(`ai access: ${status}`)
  }
}

/** `ownerId`'s access. The calls reject when the server says no, or does not answer. */
export function aiAccessOf(ownerId: string) {
  const ask = async (
    method: 'GET' | 'POST',
    body?: { note?: string },
  ): Promise<AiAccess | null> => {
    const response = await fetch('/api/ai-access', {
      method,
      credentials: 'same-origin',
      headers: {
        'x-owner-id': ownerId,
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (!response.ok) throw new AiAccessError(response.status)
    return answerSchema.parse(await response.json()).access
  }
  return {
    get: () => ask('GET'),
    /** Asks for access, with a note when there is one. Asking again changes nothing. */
    request: (note: string) =>
      ask('POST', note.trim() === '' ? {} : { note: note.trim() }),
    /** The whole record and its attempts, for "Download my data"; null when the account never asked. */
    exportRecord: async (): Promise<unknown> => {
      const response = await fetch('/api/ai-access?export=1', {
        credentials: 'same-origin',
        headers: { 'x-owner-id': ownerId },
      })
      if (!response.ok) throw new Error(`ai access: ${response.status}`)
      return exportSchema.parse(await response.json()).record
    },
  }
}

/** Query key of an account's access. */
export const AI_ACCESS_QUERY_KEY = (ownerId: string) =>
  ['ai-access', ownerId] as const

// "Plan from a picture" over the app's own server (`/api/plan-drafts`, S2): the account's
// readings and whether the feature is on, starting a reading with the prepared tiles, and how a
// reading stands. Every answer is checked with Zod; the model's draft is checked again here.
import { z } from 'zod'
import { DRAFT_WARNING_CODES, draftSchema } from '#/domain'
import { getLocale } from '#/paraglide/runtime'
import type { Draft } from '#/domain'
import type {
  DraftLocale,
  TileMediaType,
  TileRole,
} from '#/server/planDrafts/limits'

const listSchema = z.object({
  enabled: z.boolean(),
  drafts: z.array(
    z.object({ id: z.string(), state: z.string(), startedAt: z.string() }),
  ),
})
export type DraftList = z.infer<typeof listSchema>
export type DraftListEntry = DraftList['drafts'][number]

export interface TileBody {
  role: TileRole
  mediaType: TileMediaType
  /** Base64, without a `data:` prefix. */
  data: string
  x: number
  y: number
  width: number
  height: number
}

export interface StartBody {
  tiles: TileBody[]
  /** The whole sheet's size. */
  width: number
  height: number
  /** The language of the model's notes; the page's own when not given. */
  locale?: DraftLocale
}

/** Why a reading did not start; nothing was counted for any of them. */
export const START_REFUSALS = [
  'invalid',
  'signed-out',
  'other-user',
  'no-access',
  'no-attempts',
  'too-large',
  'unavailable',
  /** More than six starts in a minute (S2's limiter). */
  'slow-down',
] as const
export type StartRefusal = (typeof START_REFUSALS)[number]

export type StartAnswer =
  | { ok: true; id: string; attemptsLeft: number }
  | { ok: false; reason: StartRefusal }

const startedSchema = z.object({
  id: z.string().min(1),
  attemptsLeft: z.number().int().nonnegative(),
})
const refusedSchema = z.object({ status: z.string() })

/**
 * The model's answer with every warning code this app does not know yet made `other` with the
 * model's own sentence, so a newer server never makes the whole draft unreadable.
 */
function knownCodes(value: unknown): unknown {
  if (typeof value !== 'object' || value === null) return value
  const warnings = (value as { warnings?: unknown }).warnings
  if (!Array.isArray(warnings)) return value
  const known: readonly string[] = DRAFT_WARNING_CODES
  return {
    ...value,
    warnings: warnings.map((warning: unknown) => {
      if (typeof warning !== 'object' || warning === null) return warning
      const code = (warning as { code?: unknown }).code
      return typeof code === 'string' && !known.includes(code)
        ? { ...warning, code: 'other' }
        : warning
    }),
  }
}

export const READING_PHASES = ['waiting', 'thinking', 'writing'] as const
export type ReadingPhase = (typeof READING_PHASES)[number]

const statusSchema = z.discriminatedUnion('state', [
  z.object({
    state: z.literal('running'),
    phase: z.enum(READING_PHASES).catch('waiting'),
    rooms: z.number().int().nonnegative().catch(0),
    openings: z.number().int().nonnegative().catch(0),
    startedAt: z.string(),
  }),
  z.object({
    state: z.literal('done'),
    draft: z.preprocess(knownCodes, draftSchema),
    attemptsLeft: z.number().int().nonnegative(),
  }),
  z.object({
    state: z.literal('failed'),
    reason: z.enum(['unavailable', 'failed']).catch('failed'),
    counted: z.boolean(),
    attemptsLeft: z.number().int().nonnegative(),
  }),
])
const unusableDoneSchema = z.object({
  state: z.literal('done'),
  attemptsLeft: z.number().int().nonnegative(),
})
export type DraftStatus =
  | z.infer<typeof statusSchema>
  | { state: 'gone' }
  /** The page's session ended, or another account is signed in now: the reading goes on. */
  | { state: 'session'; reason: 'signed-out' | 'other-user' }
export type DoneDraft = { draft: Draft; attemptsLeft: number }

/** A request that did not get an answer we can use: the connection, or the server. */
export class DraftsUnreachableError extends Error {}

const headersOf = (ownerId: string, json = false): HeadersInit => ({
  'x-owner-id': ownerId,
  ...(json ? { 'content-type': 'application/json' } : {}),
})

/** The plan drafts of `ownerId`. Every call rejects with `DraftsUnreachableError` when it gets no usable answer. */
export function planDraftsOf(ownerId: string) {
  const get = async (path: string): Promise<Response> => {
    try {
      return await fetch(path, {
        credentials: 'same-origin',
        headers: headersOf(ownerId),
      })
    } catch {
      throw new DraftsUnreachableError('offline')
    }
  }
  return {
    /** Whether the feature is on, and the account's readings of the last 30 days, newest first. */
    list: async (): Promise<DraftList> => {
      const response = await get('/api/plan-drafts')
      if (!response.ok)
        throw new DraftsUnreachableError(String(response.status))
      const parsed = listSchema.safeParse(
        await response.json().catch(() => null),
      )
      if (!parsed.success) throw new DraftsUnreachableError('shape')
      return parsed.data
    },

    /** Sends the tiles and the page's language; once this answers `ok`, the attempt counts. */
    start: async (
      body: StartBody,
      signal?: AbortSignal,
    ): Promise<StartAnswer> => {
      let response: Response
      try {
        response = await fetch('/api/plan-drafts', {
          method: 'POST',
          credentials: 'same-origin',
          headers: headersOf(ownerId, true),
          body: JSON.stringify({ ...body, locale: body.locale ?? getLocale() }),
          signal,
        })
      } catch {
        throw new DraftsUnreachableError('offline')
      }
      const json: unknown = await response.json().catch(() => null)
      if (response.ok) {
        const started = startedSchema.safeParse(json)
        if (started.success) return { ok: true, ...started.data }
        throw new DraftsUnreachableError('shape')
      }
      const refused = refusedSchema.safeParse(json)
      const known: readonly string[] = START_REFUSALS
      const reason =
        refused.success && known.includes(refused.data.status)
          ? (refused.data.status as StartRefusal)
          : 'unavailable'
      return { ok: false, reason }
    },

    /** How a reading stands; `gone` for one that is not there (another account's, or past 30 days). */
    status: async (id: string): Promise<DraftStatus> => {
      const response = await get(`/api/plan-drafts/${encodeURIComponent(id)}`)
      if (response.status === 404) return { state: 'gone' }
      if (response.status === 401)
        return { state: 'session', reason: 'signed-out' }
      if (response.status === 409)
        return { state: 'session', reason: 'other-user' }
      if (!response.ok)
        throw new DraftsUnreachableError(String(response.status))
      const json: unknown = await response.json().catch(() => null)
      const parsed = statusSchema.safeParse(json)
      if (parsed.success) return parsed.data
      // A finished reading whose draft is not a draft cannot be used: it failed, and it counted.
      const done = unusableDoneSchema.safeParse(json)
      if (done.success)
        return {
          state: 'failed',
          reason: 'failed',
          counted: true,
          attemptsLeft: done.data.attemptsLeft,
        }
      throw new DraftsUnreachableError('shape')
    },
  }
}

/** Query key of the account's readings and the feature's switch. */
export const PLAN_DRAFTS_QUERY_KEY = (ownerId: string) =>
  ['plan-drafts', ownerId] as const

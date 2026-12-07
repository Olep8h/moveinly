// The Worker's side of the generation objects: one object per generation, named by its id, reached
// through the binding `PLAN_DRAFT_RUNS` (`wrangler.jsonc`). The tiles are passed on as the browser
// sent them, as a stream: the Worker never reads them (its CPU is the free plan's 10 ms).
import { z } from 'zod'
import type { RunStatus } from './runObject'

/** What the Worker needs of an object: its `fetch`. */
export interface RunStub {
  fetch: (request: Request) => Promise<Response>
}

export interface PlanDraftRuns {
  /** Starts generation `id` with the browser's request; the object's answer is passed on. */
  start: (id: string, request: Request) => Promise<Response>
  status: (id: string) => Promise<RunStatus>
  /** Removes everything the object holds; false when it could not be told. */
  forget: (id: string) => Promise<boolean>
}

const BASE = 'https://plan-draft-run'

const statusSchema = z.discriminatedUnion('state', [
  z.object({ state: z.literal('none') }),
  z.object({
    state: z.literal('running'),
    phase: z.enum(['waiting', 'thinking', 'writing']),
    rooms: z.number(),
    openings: z.number(),
    startedAt: z.string(),
  }),
  // The draft is checked again by the browser (`draftSchema`); the Worker only passes it on.
  z.object({
    state: z.literal('done'),
    draft: z.custom<Extract<RunStatus, { state: 'done' }>['draft']>(
      (value) => typeof value === 'object' && value !== null,
    ),
  }),
  z.object({
    state: z.literal('failed'),
    reason: z.enum(['failed', 'unavailable']),
    counted: z.boolean(),
  }),
])

export function planDraftRunsOver(
  stubOf: (id: string) => RunStub,
): PlanDraftRuns {
  return {
    start: (id, request) => {
      const forwarded = new Request(`${BASE}/start`, request)
      forwarded.headers.set('x-generation-id', id)
      forwarded.headers.delete('cookie')
      return stubOf(id).fetch(forwarded)
    },
    status: async (id) => {
      const response = await stubOf(id).fetch(new Request(`${BASE}/status`))
      if (!response.ok) throw new Error(`status ${response.status}`)
      return statusSchema.parse(await response.json())
    },
    forget: async (id) => {
      try {
        const response = await stubOf(id).fetch(
          new Request(`${BASE}/forget`, { method: 'POST' }),
        )
        return response.ok
      } catch {
        return false
      }
    },
  }
}

/** The Workers binding of a Durable Object namespace, as far as it is used here. */
interface Namespace {
  idFromName: (name: string) => unknown
  get: (id: unknown) => RunStub
}

const isNamespace = (value: unknown): value is Namespace =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Partial<Namespace>).idFromName === 'function' &&
  typeof (value as Partial<Namespace>).get === 'function'

/** The objects behind the binding; null where there is none. */
export function planDraftRunsOf(binding: unknown): PlanDraftRuns | null {
  if (!isNamespace(binding)) return null
  return planDraftRunsOver((id) => binding.get(binding.idFromName(id)))
}

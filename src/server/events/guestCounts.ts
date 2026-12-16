// The counter of steps without an account: one Durable Object (`GuestCountsObject.ts`, named `all`),
// so that no guest ever wakes the database (the hours of its free plan;
// `docs/superpowers/specs/2026-12-16-guest-events-options.md`). This is what the object does, as
// plain functions over its storage, and the Worker's side of it. One entry of the storage holds a
// day's (UTC) sums, so a visit's whole batch is one written row. Finished days go to Postgres at
// night (`copyGuestCounts`) and only then from here.
import { z } from 'zod'
import { GUEST_LOCALES, GUEST_STEP_KEYS } from './guestSteps'
import type { GuestCount, GuestLocale } from './guestSteps'

/** The part of the object's storage it uses (`ctx.storage`). */
export interface CountsStorage {
  get: <T>(key: string) => Promise<T | undefined>
  put: (key: string, value: unknown) => Promise<void>
  delete: (keys: string[]) => Promise<unknown>
  list: <T>(options: { prefix: string }) => Promise<Map<string, T>>
}

/** A day's sums: `<step>|<locale>|<p for a phone, else o>` to a number of visits. */
type DaySums = Record<string, number>

const DAY = 'day:'
const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const batchSchema = z.object({
  day: daySchema,
  steps: z.array(z.string()),
  locale: z.enum(GUEST_LOCALES),
  phone: z.boolean(),
})
const forgetSchema = z.object({ days: z.array(daySchema) })

export type GuestBatch = z.infer<typeof batchSchema>

const sumKey = (step: string, locale: GuestLocale, phone: boolean) =>
  `${step}|${locale}|${phone ? 'p' : 'o'}`

/** The sum a stored key names; null for a step this version does not know. */
function countOf(day: string, key: string, visits: number): GuestCount | null {
  const [step, locale, device] = key.split('|')
  if (!GUEST_STEP_KEYS.has(step)) return null
  const known = GUEST_LOCALES.find((each) => each === locale)
  if (known === undefined) return null
  return { day, step, locale: known, phone: device === 'p', visits }
}

export async function answerCountsObject(
  request: Request,
  storage: CountsStorage,
): Promise<Response> {
  const { pathname } = new URL(request.url)
  if (request.method === 'POST' && pathname === '/add') {
    const { day, steps, locale, phone } = batchSchema.parse(
      await request.json(),
    )
    // Nothing else of the object runs between the read and the write (its input gate).
    const sums: DaySums = (await storage.get<DaySums>(DAY + day)) ?? {}
    for (const step of new Set(steps)) {
      const key = sumKey(step, locale, phone)
      sums[key] = (sums[key] ?? 0) + 1
    }
    await storage.put(DAY + day, sums)
    return Response.json({ status: 'ok' })
  }
  if (request.method === 'GET' && pathname === '/days') {
    const days = await storage.list<DaySums>({ prefix: DAY })
    const counts = [...days].flatMap(([key, sums]) =>
      Object.entries(sums).flatMap(
        ([sum, visits]) => countOf(key.slice(DAY.length), sum, visits) ?? [],
      ),
    )
    return Response.json({ counts })
  }
  if (request.method === 'POST' && pathname === '/forget') {
    const { days } = forgetSchema.parse(await request.json())
    if (days.length > 0) await storage.delete(days.map((day) => DAY + day))
    return Response.json({ status: 'ok' })
  }
  return new Response(null, { status: 404 })
}

/** The counter as the Worker uses it. Every call rejects when the object did not answer. */
export interface GuestCounter {
  add: (batch: GuestBatch) => Promise<void>
  /** Every sum the object still holds: today's, and days not copied yet. */
  counts: () => Promise<GuestCount[]>
  forget: (days: string[]) => Promise<void>
}

export interface CounterStub {
  fetch: (request: Request) => Promise<Response>
}

const BASE = 'https://guest-counts'
const countsSchema = z.object({
  counts: z.array(
    z.object({
      day: daySchema,
      step: z.string(),
      locale: z.enum(GUEST_LOCALES),
      phone: z.boolean(),
      visits: z.number().int(),
    }),
  ),
})

export function guestCounterOver(stub: () => CounterStub): GuestCounter {
  const ask = async (path: string, body?: unknown): Promise<unknown> => {
    const response = await stub().fetch(
      new Request(BASE + path, {
        method: body === undefined ? 'GET' : 'POST',
        body: body === undefined ? undefined : JSON.stringify(body),
      }),
    )
    if (!response.ok) throw new Error(`${path}: ${response.status}`)
    return response.json()
  }
  return {
    add: async (batch) => {
      await ask('/add', batch)
    },
    counts: async () => countsSchema.parse(await ask('/days')).counts,
    forget: async (days) => {
      await ask('/forget', { days })
    },
  }
}

/** The Workers binding of a Durable Object namespace, as far as it is used here. */
interface Namespace {
  idFromName: (name: string) => unknown
  get: (id: unknown) => CounterStub
}

const isNamespace = (value: unknown): value is Namespace =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Partial<Namespace>).idFromName === 'function' &&
  typeof (value as Partial<Namespace>).get === 'function'

/** The counter behind the binding `GUEST_COUNTS`; null where there is none. */
export function guestCounterOf(binding: unknown): GuestCounter | null {
  if (!isNamespace(binding)) return null
  return guestCounterOver(() => binding.get(binding.idFromName('all')))
}

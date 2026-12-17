// What a generation's Durable Object (`PlanDraftRun`, one per generation, named by its id) does,
// as plain functions over its storage, so tests need no runtime. `/start` checks the tiles, takes
// an attempt and starts the call; the object keeps running while the call is in flight with no
// one connected. `/status` gives the progress or the answer; `/forget` removes everything. The
// answer is kept 30 days: the alarm then removes everything the object holds. A watchdog alarm
// 11 minutes after the start marks a run that never finished as lost (the database's sweep gives
// the attempt back). The tiles are never stored: they live in memory until the call is sent.
import { readBodyText } from './bodyText'
import { inputTokensOf } from './cost'
import { generateDraft } from './generate'
import { finishGeneration, reserveGeneration } from './generations'
import {
  CALL_TIMEOUT_MS,
  DAY_MS,
  DRAFT_KEPT_DAYS,
  MAX_DRAFT_BODY_BYTES,
  PLAN_DRAFT_MODEL,
  WATCHDOG_AFTER_MS,
} from './limits'
import { progressOf } from './progress'
import { readDraftRequest } from './request'
import { generationSummaryOf } from './summary'
import type { Draft } from '#/domain'
import type { ProjectsDb } from '#/server/projects/store'
import type { DraftJob, DraftOutcome, GenerateDeps } from './generate'
import type { Reservation } from './generations'
import type { DraftInput } from './request'
import type { StreamPhase } from './stream'

/** The part of the object's storage it uses (`ctx.storage`). */
export interface RunStorage {
  get: <T>(key: string) => Promise<T | undefined>
  put: (key: string, value: unknown) => Promise<void>
  deleteAll: () => Promise<void>
  setAlarm: (at: number) => Promise<void>
  deleteAlarm: () => Promise<void>
}

export type RunPhase = 'waiting' | StreamPhase

/** What is stored under `meta`; the draft itself under `draft`. */
export interface RunMeta {
  ownerId: string
  startedAt: number
  state: 'running' | 'done' | 'failed'
  /** For `failed`: whether the attempt counted, and the person's words for it. */
  counted?: boolean
  reason?: 'failed' | 'unavailable'
  finishedAt?: number
}

/** The object's memory: the run in flight (lost with the object, which the watchdog notices). */
export interface RunMemory {
  live: { phase: RunPhase; text: string } | null
}

export interface RunDeps {
  storage: RunStorage
  db: ProjectsDb | null
  apiKey: string | null
  fetch: GenerateDeps['fetch']
  /** The instructions go through the API's prompt cache. */
  cacheInstructions?: boolean
  now: () => number
  /** Keeps the object at work after the answer (`ctx.waitUntil`). */
  keep: (work: Promise<unknown>) => void
  log?: (message: string, details: Record<string, unknown>) => void
}

/** What `/status` answers. */
export type RunStatus =
  | { state: 'none' }
  | {
      state: 'running'
      phase: RunPhase
      rooms: number
      openings: number
      startedAt: string
    }
  | { state: 'done'; draft: Draft }
  | { state: 'failed'; reason: 'failed' | 'unavailable'; counted: boolean }

const json = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
const refuse = (status: number, name: string) => json(status, { status: name })

export async function answerRunObject(
  request: Request,
  deps: RunDeps,
  memory: RunMemory,
): Promise<Response> {
  const { pathname } = new URL(request.url)
  if (request.method === 'POST' && pathname === '/start')
    return startRun(request, deps, memory)
  if (request.method === 'GET' && pathname === '/status')
    return json(200, await runStatusOf(deps, memory))
  if (request.method === 'POST' && pathname === '/forget') {
    await forgetRun(deps.storage, memory)
    return json(200, { status: 'ok' })
  }
  return refuse(404, 'not-found')
}

async function startRun(
  request: Request,
  deps: RunDeps,
  memory: RunMemory,
): Promise<Response> {
  const ownerId = request.headers.get('x-owner-id') ?? ''
  const id = request.headers.get('x-generation-id') ?? ''
  if (ownerId === '' || id === '') return refuse(400, 'invalid')
  if ((await deps.storage.get<RunMeta>('meta')) !== undefined)
    return refuse(409, 'exists')
  const input = await readInput(request)
  if (input === 'too-large') return refuse(413, 'too-large')
  if (input === null) return refuse(400, 'invalid')
  const { db, apiKey } = deps
  if (db === null || apiKey === null) return refuse(503, 'unavailable')
  const startedAt = deps.now()
  let reserved: Reservation
  try {
    reserved = await reserveGeneration(
      db,
      { id, ownerId, model: PLAN_DRAFT_MODEL },
      new Date(startedAt),
    )
  } catch {
    return refuse(503, 'unavailable')
  }
  // The Worker checked the access and the cap; another tab or account came in meanwhile.
  if (reserved.result === 'over-cap') return refuse(503, 'unavailable')
  if (reserved.result === 'no-attempts') return refuse(403, 'no-attempts')
  const meta: RunMeta = { ownerId, startedAt, state: 'running' }
  await deps.storage.put('meta', meta)
  await deps.storage.setAlarm(startedAt + WATCHDOG_AFTER_MS)
  memory.live = { phase: 'waiting', text: '' }
  // Only the job holds the tiles from here, and the call lets go of them once sent.
  // The sheet's size outlives the tiles: the owner's log counts what the person will be shown.
  const sheet = { width: input.width, height: input.height }
  deps.keep(
    runToEnd(id, { input }, sheet, { ...deps, db, apiKey }, memory, meta),
  )
  return json(202, { id, attemptsLeft: reserved.attemptsLeft })
}

/** The body's text is dropped as soon as it is parsed; the parsed tiles become the input. */
async function readInput(
  request: Request,
): Promise<DraftInput | 'too-large' | null> {
  const text = await readBodyText(request, MAX_DRAFT_BODY_BYTES)
  if (text === null) return 'too-large'
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    return null
  }
  return readDraftRequest(value)
}

async function runToEnd(
  id: string,
  job: DraftJob,
  sheet: { width: number; height: number },
  deps: RunDeps & { db: ProjectsDb; apiKey: string },
  memory: RunMemory,
  meta: RunMeta,
): Promise<void> {
  let outcome: DraftOutcome
  try {
    outcome = await generateDraft(job, {
      apiKey: deps.apiKey,
      fetch: deps.fetch,
      cacheInstructions: deps.cacheInstructions,
      signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
      listener: {
        onDelta: (phase, chunk) => {
          if (memory.live === null) return
          memory.live.phase = phase
          memory.live.text += chunk
        },
      },
    })
  } catch {
    outcome = {
      kind: 'refunded',
      error: 'internal',
      usage: null,
      costMicroUsd: 0,
    }
  }
  memory.live = null
  const finishedAt = deps.now()
  // Forgotten meanwhile (the account was closed): nothing of the answer is kept.
  if ((await deps.storage.get<RunMeta>('meta')) !== undefined) {
    if (outcome.kind === 'done') await deps.storage.put('draft', outcome.draft)
    await deps.storage.put('meta', finishedMeta(meta, outcome, finishedAt))
    await deps.storage.setAlarm(finishedAt + DRAFT_KEPT_DAYS * DAY_MS)
  }
  deps.log?.('plan draft finished', {
    kind: outcome.kind,
    error: outcome.kind === 'done' ? null : outcome.error,
    inputTokens: outcome.usage && inputTokensOf(outcome.usage),
    // How often the instructions were in the cache (`PLAN_DRAFTS_CACHE`).
    cacheReadTokens: outcome.usage?.cache_read_input_tokens ?? null,
    outputTokens: outcome.usage?.output_tokens ?? null,
    costMicroUsd: outcome.costMicroUsd,
    seconds: Math.round((finishedAt - meta.startedAt) / 1000),
  })
  const summary =
    outcome.kind === 'done' ? generationSummaryOf(outcome.draft, sheet) : null
  // The row is the record of spend: tried a few times; if it still fails, the sweep gives the
  // attempt back after 10 minutes and the spend is missing from the cap (logged above).
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await finishGeneration(
        deps.db,
        id,
        outcome,
        new Date(finishedAt),
        summary,
      )
      return
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)))
    }
  }
}

function finishedMeta(
  meta: RunMeta,
  outcome: DraftOutcome,
  finishedAt: number,
): RunMeta {
  if (outcome.kind === 'done') return { ...meta, state: 'done', finishedAt }
  return {
    ...meta,
    state: 'failed',
    counted: outcome.kind === 'failed',
    reason: outcome.kind === 'failed' ? 'failed' : 'unavailable',
    finishedAt,
  }
}

export async function runStatusOf(
  deps: Pick<RunDeps, 'storage'>,
  memory: RunMemory,
): Promise<RunStatus> {
  const meta = await deps.storage.get<RunMeta>('meta')
  if (meta === undefined) return { state: 'none' }
  if (meta.state === 'running') {
    const live = memory.live
    return {
      state: 'running',
      phase: live?.phase ?? 'waiting',
      ...progressOf(live?.text ?? ''),
      startedAt: new Date(meta.startedAt).toISOString(),
    }
  }
  if (meta.state === 'done') {
    const draft = await deps.storage.get<Draft>('draft')
    return draft === undefined ? { state: 'none' } : { state: 'done', draft }
  }
  return {
    state: 'failed',
    reason: meta.reason ?? 'failed',
    counted: meta.counted ?? true,
  }
}

export async function forgetRun(
  storage: RunStorage,
  memory: RunMemory,
): Promise<void> {
  memory.live = null
  await storage.deleteAlarm()
  await storage.deleteAll()
}

/** The alarm: the watchdog of a run, then the end of the 30 days. */
export async function onRunAlarm(
  deps: Pick<RunDeps, 'storage' | 'now'>,
  memory: RunMemory,
): Promise<void> {
  const { storage } = deps
  const meta = await storage.get<RunMeta>('meta')
  if (meta === undefined) {
    await storage.deleteAll()
    return
  }
  const now = deps.now()
  if (meta.state === 'running') {
    if (now < meta.startedAt + WATCHDOG_AFTER_MS) {
      await storage.setAlarm(meta.startedAt + WATCHDOG_AFTER_MS)
      return
    }
    // Never finished: the object was lost mid-call. The sweep gives the attempt back.
    memory.live = null
    await storage.put('meta', {
      ...meta,
      state: 'failed',
      counted: false,
      reason: 'unavailable',
      finishedAt: now,
    } satisfies RunMeta)
    await storage.setAlarm(now + DRAFT_KEPT_DAYS * DAY_MS)
    return
  }
  const expiresAt =
    (meta.finishedAt ?? meta.startedAt) + DRAFT_KEPT_DAYS * DAY_MS
  if (now >= expiresAt) await storage.deleteAll()
  else await storage.setAlarm(expiresAt)
}

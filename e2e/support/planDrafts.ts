import type { Route } from '@playwright/test'
import type { AiAccessAnswer } from './aiAccess'

/** How a reading the page starts ends, in the stand-in. */
export type DraftOutcome =
  | 'plan'
  | 'plan-with-doors'
  | 'plan-without-scale'
  | 'not-a-plan'
  | 'unavailable'
  | 'failed'

/** One tile of a POST, without its picture (what a spec checks). */
export interface SentTile {
  role: string
  mediaType: string
  x: number
  y: number
  width: number
  height: number
  bytes: number
}

interface Run {
  id: string
  width: number
  height: number
  startedAt: string
  polls: number
}

/** What `/api/plan-drafts**` answers from, and what the page sent it. */
export interface PlanDraftsState {
  enabled: boolean
  outcome: DraftOutcome
  /** A refusal for the next POST, instead of a start (`{ status }` with this HTTP status). */
  refuse: { status: number; reason: string } | null
  /** Readings already on the server when the test starts (the list's `drafts`). */
  listed: Array<{ id: string; state: string; startedAt: string }>
  /** The draft a GET of a listed id answers with, for a reading started before the page. */
  listedSheet: { width: number; height: number }
  /** The POSTs: their sizes and tiles, without the pictures. */
  sent: Array<{ width: number; height: number; tiles: SentTile[] }>
  runs: Run[]
  /** Polls answered "running" before a reading is done. */
  pollsBeforeDone: number
}

export const planDraftsOff = (): PlanDraftsState => ({
  enabled: false,
  outcome: 'plan',
  refuse: null,
  listed: [],
  listedSheet: { width: 1000, height: 800 },
  sent: [],
  runs: [],
  pollsBeforeDone: 2,
})

/** An account that may read three plans and has read none. */
export const approvedAccess = (used = 0): AiAccessAnswer => ({
  state: 'approved',
  granted: 3,
  used,
  requestedAt: '2026-12-01T10:00:00.000Z',
})

/**
 * A small synthetic draft in the sheet's own pixels (never a real plan): a living room and a
 * bedroom side by side, a door between them and a window. With a scale, the flat is 6 m wide.
 * `secondDoor`: another door right beside the first, which way it opens not read.
 */
export function syntheticDraft(
  width: number,
  height: number,
  withScale: boolean,
  secondDoor = false,
) {
  const x = (share: number) => Math.round(width * share)
  const y = (share: number) => Math.round(height * share)
  const wall = Math.max(4, Math.round(width * 0.015))
  const mid = x(0.4)
  return {
    kind: 'floor-plan',
    levelsOnSheet: 1,
    labels: [],
    warnings: withScale
      ? [
          { code: 'scale-doubt', room: null, text: 'The sizes disagree.' },
          {
            code: 'other',
            room: null,
            text: 'The balcony door is drawn faintly.',
          },
        ]
      : [],
    scale: withScale
      ? {
          mmPerPixel: 6000 / (x(0.7) - x(0.1)),
          source: 'dimension',
          evidence: '600',
        }
      : { mmPerPixel: null, source: 'none', evidence: '' },
    outline: null,
    rooms: [
      {
        id: 'r1',
        name: 'Living room',
        kind: 'room',
        labelledArea: null,
        contour: [
          { x: x(0.1), y: y(0.1) },
          { x: mid, y: y(0.1) },
          { x: mid, y: y(0.6) },
          { x: x(0.1), y: y(0.6) },
        ],
      },
      {
        id: 'r2',
        name: 'Bedroom',
        kind: 'room',
        labelledArea: null,
        contour: [
          { x: mid + wall, y: y(0.1) },
          { x: x(0.7), y: y(0.1) },
          { x: x(0.7), y: y(0.6) },
          { x: mid + wall, y: y(0.6) },
        ],
      },
    ],
    openings: [
      {
        type: 'door',
        from: { x: mid + wall / 2, y: y(0.3) },
        to: { x: mid + wall / 2, y: y(0.42) },
        opensInto: 'r2',
        hingeEnd: 'start',
        leaves: 'single',
      },
      ...(secondDoor
        ? [
            {
              type: 'door',
              from: { x: mid + wall / 2, y: y(0.45) },
              to: { x: mid + wall / 2, y: y(0.57) },
              opensInto: null,
              hingeEnd: null,
              leaves: null,
            },
          ]
        : []),
      {
        type: 'window',
        from: { x: x(0.18), y: y(0.1) - wall / 2 },
        to: { x: x(0.3), y: y(0.1) - wall / 2 },
      },
    ],
  }
}

const notAPlan = {
  kind: 'not-a-plan',
  levelsOnSheet: 0,
  labels: [],
  warnings: [],
  scale: { mmPerPixel: null, source: 'none', evidence: '' },
  outline: null,
  rooms: [],
  openings: [],
}

interface PostBody {
  width: number
  height: number
  tiles: Array<Omit<SentTile, 'bytes'> & { data: string }>
}

function attemptsLeft(access: AiAccessAnswer | null) {
  return access ? Math.max(access.granted - access.used, 0) : 0
}

/**
 * Stands in for S2's `/api/plan-drafts` (list, start, status) with recorded answers: a POST is
 * taken (an attempt is used on the `aiAccess` stand-in) and its reading is "running" for
 * `pollsBeforeDone` polls (thinking, then writing with its rooms), then ends by `outcome`.
 */
export function answerPlanDrafts(
  route: Route,
  state: PlanDraftsState,
  access: { access: AiAccessAnswer | null },
) {
  const request = route.request()
  const path = new URL(request.url()).pathname
  const id = /\/api\/plan-drafts\/([^/]+)$/.exec(path)?.[1]
  if (request.method() === 'GET' && id === undefined)
    return route.fulfill({
      json: state.enabled
        ? {
            enabled: true,
            drafts: [
              ...state.listed,
              ...state.runs.map((run) => ({
                id: run.id,
                state: run.polls > state.pollsBeforeDone ? 'done' : 'running',
                startedAt: run.startedAt,
              })),
            ],
          }
        : { enabled: false, drafts: [] },
    })
  if (request.method() === 'POST' && id === undefined) {
    if (!state.enabled)
      return route.fulfill({ status: 503, json: { status: 'unavailable' } })
    if (state.refuse) {
      const { status, reason } = state.refuse
      return route.fulfill({ status, json: { status: reason } })
    }
    const body = request.postDataJSON() as PostBody
    state.sent.push({
      width: body.width,
      height: body.height,
      tiles: body.tiles.map(({ data, ...tile }) => ({
        ...tile,
        bytes: Math.floor((data.length * 3) / 4),
      })),
    })
    if (access.access) access.access.used++
    const run = {
      id: crypto.randomUUID(),
      width: body.width,
      height: body.height,
      startedAt: new Date().toISOString(),
      polls: 0,
    }
    state.runs.push(run)
    return route.fulfill({
      status: 202,
      json: { id: run.id, attemptsLeft: attemptsLeft(access.access) },
    })
  }
  if (request.method() === 'GET' && id !== undefined) {
    const listed = state.listed.find((entry) => entry.id === id)
    const run =
      state.runs.find((entry) => entry.id === id) ??
      (listed
        ? {
            id,
            ...state.listedSheet,
            startedAt: listed.startedAt,
            polls: state.pollsBeforeDone,
          }
        : undefined)
    if (!run)
      return route.fulfill({ status: 404, json: { status: 'not-found' } })
    if (!state.runs.includes(run)) state.runs.push(run)
    run.polls++
    const left = attemptsLeft(access.access)
    if (run.polls <= state.pollsBeforeDone)
      return route.fulfill({
        json: {
          state: 'running',
          phase: run.polls === 1 ? 'thinking' : 'writing',
          rooms: run.polls === 1 ? 0 : 2,
          openings: run.polls === 1 ? 0 : 1,
          startedAt: run.startedAt,
        },
      })
    switch (state.outcome) {
      case 'unavailable':
        return route.fulfill({
          json: {
            state: 'failed',
            reason: 'unavailable',
            counted: false,
            attemptsLeft: left + 1,
          },
        })
      case 'failed':
        return route.fulfill({
          json: {
            state: 'failed',
            reason: 'failed',
            counted: true,
            attemptsLeft: left,
          },
        })
      case 'not-a-plan':
        return route.fulfill({
          json: { state: 'done', draft: notAPlan, attemptsLeft: left },
        })
      default:
        return route.fulfill({
          json: {
            state: 'done',
            draft: syntheticDraft(
              run.width,
              run.height,
              state.outcome !== 'plan-without-scale',
              state.outcome === 'plan-with-doors',
            ),
            attemptsLeft: left,
          },
        })
    }
  }
  return route.fulfill({ status: 405, json: { status: 'invalid' } })
}

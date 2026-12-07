import { makePlanPng } from './png'
import { expect } from '@playwright/test'
import type { Page, Route } from '@playwright/test'

/** A message as `/api/admin/feedback` lists it (`AdminFeedback` on the server). */
export interface AdminMessage {
  id: string
  createdAt: string
  topic: 'country' | 'kind' | 'how' | 'bug' | 'other'
  country: string | null
  shops: string | null
  message: string
  replyEmail: string | null
  fromAccount: boolean
  page: string
  locale: string
  viewportW: number
  viewportH: number
  dpr: number
  build: string
  hasScreenshot: boolean
  doneAt: string | null
}

const hoursAgo = (hours: number) =>
  new Date(Date.now() - hours * 3_600_000).toISOString()

/** The mockup's messages: two countries, a guest, a screenshot, one already done. */
export function sampleMessages(): AdminMessage[] {
  const base = {
    shops: null,
    country: null,
    fromAccount: true,
    dpr: 1,
    build: 'e2f5c07',
    hasScreenshot: false,
    doneAt: null,
  }
  return [
    {
      ...base,
      id: '3b1f7a52-8c6e-4f0a-9d4e-1a2b3c4d5e01',
      createdAt: hoursAgo(1),
      topic: 'country',
      country: 'PL',
      shops: 'IKEA, Agata',
      message:
        'Would love IKEA and Agata with prices in złoty, we are moving to Kraków in March.',
      replyEmail: 'marta@example.com',
      page: '/catalog',
      locale: 'en',
      viewportW: 1440,
      viewportH: 900,
      dpr: 2,
      hasScreenshot: true,
    },
    {
      ...base,
      id: '3b1f7a52-8c6e-4f0a-9d4e-1a2b3c4d5e02',
      createdAt: hoursAgo(3),
      topic: 'bug',
      message:
        'The door handle jumps when I drag it near the corner of the kitchen.',
      replyEmail: 'petr@example.com',
      page: '/projects/7f9c',
      locale: 'cs',
      viewportW: 1280,
      viewportH: 800,
      hasScreenshot: true,
    },
    {
      ...base,
      id: '3b1f7a52-8c6e-4f0a-9d4e-1a2b3c4d5e03',
      createdAt: hoursAgo(26),
      topic: 'kind',
      message: 'A crib and a changing table, please.',
      replyEmail: null,
      page: '/editor',
      locale: 'en',
      viewportW: 390,
      viewportH: 844,
      dpr: 3,
    },
    {
      ...base,
      id: '3b1f7a52-8c6e-4f0a-9d4e-1a2b3c4d5e04',
      createdAt: hoursAgo(50),
      topic: 'how',
      message: 'How do I make an L-shaped room?',
      replyEmail: 'guest@example.com',
      fromAccount: false,
      page: '/editor',
      locale: 'cs',
      viewportW: 1366,
      viewportH: 768,
    },
    {
      ...base,
      id: '3b1f7a52-8c6e-4f0a-9d4e-1a2b3c4d5e05',
      createdAt: hoursAgo(80),
      topic: 'country',
      country: 'DE',
      shops: 'Home24, Otto',
      message: 'Home24 and Otto, please.',
      replyEmail: 'jonas@example.com',
      page: '/catalog',
      locale: 'en',
      viewportW: 1920,
      viewportH: 1080,
    },
    {
      ...base,
      id: '3b1f7a52-8c6e-4f0a-9d4e-1a2b3c4d5e06',
      createdAt: hoursAgo(120),
      topic: 'country',
      country: 'PL',
      message: 'Black Red White, please.',
      replyEmail: 'ola@example.com',
      page: '/catalog',
      locale: 'en',
      viewportW: 1536,
      viewportH: 864,
      doneAt: hoursAgo(100),
    },
  ]
}

const EVENT_NAMES = [
  'signed_up',
  'email_confirmed',
  'quiz_done',
  'project_created',
  'room_drawn',
  'item_added',
  'product_added_by_link',
  'product_chosen_from_catalogue',
  'budget_set',
  'budget_applied',
  'shopping_list_opened',
  'view_3d_opened',
  'project_exported',
  'shop_opened',
  'feedback_sent',
  'returned',
]

/** Twelve ISO weeks, newest first: a few accounts in the latest two, zeros before. */
export function sampleFunnel(): Array<{
  week: string
  counts: Record<string, number>
}> {
  return Array.from({ length: 12 }, (_, index) => ({
    week: `2026-W${String(49 - index).padStart(2, '0')}`,
    counts: Object.fromEntries(
      EVENT_NAMES.map((name, step) => [
        name,
        index < 2 ? Math.max(0, 9 - step - index * 3) : 0,
      ]),
    ),
  }))
}

/** An account as `/api/admin/ai-requests` lists it (`AdminAiRequest` on the server). */
export interface AdminAiRequest {
  ownerId: string
  email: string
  note: string | null
  state: 'requested' | 'approved' | 'rejected' | 'revoked'
  granted: number
  used: number
  requestedAt: string
  decidedAt: string | null
}

/** Two waiting, one approved with two of five used, one rejected. */
export function sampleAiRequests(): AdminAiRequest[] {
  const base = { granted: 0, used: 0, decidedAt: null, note: null }
  return [
    {
      ...base,
      ownerId: 'user-21',
      email: 'eva@example.com',
      note: 'A new-build flat in Brno, the plan is a scan from the developer.',
      state: 'requested',
      requestedAt: hoursAgo(2),
    },
    {
      ...base,
      ownerId: 'user-22',
      email: 'tom@example.com',
      state: 'requested',
      requestedAt: hoursAgo(30),
    },
    {
      ...base,
      ownerId: 'user-23',
      email: 'lena@example.com',
      note: 'Two flats to compare.',
      state: 'approved',
      granted: 5,
      used: 2,
      requestedAt: hoursAgo(60),
      decidedAt: hoursAgo(50),
    },
    {
      ...base,
      ownerId: 'user-24',
      email: 'spam@example.com',
      state: 'rejected',
      requestedAt: hoursAgo(90),
      decidedAt: hoursAgo(80),
    },
  ]
}

/** What the fixture's owner has, and what the page asked of it. */
export interface AdminState {
  messages: AdminMessage[]
  /** Ids the page marked done, in order. */
  marked: string[]
  aiRequests: AdminAiRequest[]
  /** The decisions the page sent, in order. */
  aiDecisions: Array<{ ownerId: string; action: string; count?: number }>
}

/** This month's spend the stand-in reports: 12.35 USD. */
export const SAMPLE_SPEND_MICRO_USD = 12_345_678

/** Answers the owner's access requests as the server would: the list, and a decision. */
function answerAiRequests(route: Route, state: AdminState, url: URL) {
  const request = route.request()
  const decision = /^\/api\/admin\/ai-requests\/([^/]+)\/([^/]+)$/.exec(
    url.pathname,
  )
  if (url.pathname === '/api/admin/ai-requests' && request.method() === 'GET') {
    const wanted = url.searchParams.get('state') ?? 'waiting'
    const requests = state.aiRequests
      .filter(
        (row) =>
          wanted === 'all' ||
          (wanted === 'waiting'
            ? row.state === 'requested'
            : row.state === 'approved'),
      )
      .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))
    const attemptsLeft = state.aiRequests
      .filter((row) => row.state === 'approved')
      .reduce((sum, row) => sum + row.granted - row.used, 0)
    return route.fulfill({
      json: {
        status: 'ok',
        requests,
        limit: 200,
        spend: { microUsd: SAMPLE_SPEND_MICRO_USD, capUsd: 85 },
        attemptsLeft,
      },
    })
  }
  if (decision && request.method() === 'POST') {
    const ownerId = decodeURIComponent(decision[1])
    const action = decision[2]
    const body = request.postDataJSON() as { count?: number } | null
    state.aiDecisions.push({ ownerId, action, count: body?.count })
    const row = state.aiRequests.find((each) => each.ownerId === ownerId)
    if (row === undefined)
      return route.fulfill({ status: 404, json: { status: 'not-found' } })
    const count = body?.count ?? 0
    if (action === 'approve' && row.state !== 'approved') {
      row.state = 'approved'
      row.granted = row.used + count
    } else if (action === 'add' && row.state === 'approved')
      row.granted += count
    else if (action === 'reject' && row.state === 'requested')
      row.state = 'rejected'
    else if (action === 'revoke' && row.state === 'approved') {
      row.state = 'revoked'
      row.granted = row.used
    } else
      return route.fulfill({
        status: 409,
        json: { status: 'wrong-state', request: row },
      })
    row.decidedAt = new Date().toISOString()
    return route.fulfill({ json: { status: 'ok', request: row } })
  }
  return answerAsNobody(route)
}

/**
 * Answers `/api/admin/**` as the server answers the owner: the list with its filters, "done"
 * (the first date kept), a screenshot, the funnel. Anything else is "not found".
 */
export async function answerAsOwner(route: Route, state: AdminState) {
  const request = route.request()
  const url = new URL(request.url())
  const done = /^\/api\/admin\/feedback\/([^/]+)\/done$/.exec(url.pathname)
  const shot = /^\/api\/admin\/feedback\/([^/]+)\/screenshot$/.exec(
    url.pathname,
  )
  if (url.pathname === '/api/admin/feedback' && request.method() === 'GET') {
    const topic = url.searchParams.get('topic')
    const country = url.searchParams.get('country')
    const wanted = url.searchParams.get('state') ?? 'new'
    const feedback = state.messages.filter(
      (message) =>
        (!topic || message.topic === topic) &&
        (!country || message.country === country.toUpperCase()) &&
        (wanted === 'all' || (wanted === 'done') === (message.doneAt !== null)),
    )
    return route.fulfill({ json: { status: 'ok', feedback, limit: 200 } })
  }
  if (done && request.method() === 'POST') {
    state.marked.push(done[1])
    const message = state.messages.find((each) => each.id === done[1])
    if (message === undefined)
      return route.fulfill({ status: 404, json: { status: 'not-found' } })
    message.doneAt ??= new Date().toISOString()
    return route.fulfill({ json: { status: 'ok' } })
  }
  if (shot && request.method() === 'GET')
    return route.fulfill({
      contentType: 'image/png',
      headers: { 'cache-control': 'private, no-store' },
      body: makePlanPng(40, 30),
    })
  if (url.pathname.startsWith('/api/admin/ai-requests'))
    return answerAiRequests(route, state, url)
  if (url.pathname === '/api/admin/funnel')
    return route.fulfill({ json: { status: 'ok', weeks: sampleFunnel() } })
  return answerAsNobody(route)
}

/** What the server gives anyone but the owner: "not found", as for a path that does not exist. */
export const answerAsNobody = (route: Route) =>
  route.fulfill({
    status: 404,
    contentType: 'text/html',
    headers: { 'cache-control': 'no-store' },
    body: '<p>Not Found</p>',
  })

interface RouterWindow {
  __TSR_ROUTER__?: {
    state: { status: string }
    navigate: (options: {
      to: string
      search?: Record<string, string>
    }) => Promise<void>
  }
}

/**
 * Opens the owner's page as the owner sees it. The test server knows no owner (the session is
 * the browser's stand-in), so it sends this path's not-found page; the page is reached instead
 * as the app reaches it, by the router of a page that has come to life, and its requests are
 * answered by the fixture.
 */
export async function openAdminPage(
  page: Page,
  options: {
    locale?: 'en' | 'cs'
    search?: Record<string, string>
    /** The owner's page to open; the feedback list by default. */
    path?: '/admin/feedback' | '/admin/ai-requests'
  } = {},
) {
  const path = options.path ?? '/admin/feedback'
  await page.goto(options.locale === 'cs' ? '/cs' : '/')
  await page.waitForFunction(
    () =>
      document.readyState === 'complete' &&
      (window as RouterWindow).__TSR_ROUTER__?.state.status === 'idle',
  )
  await expect(async () => {
    await page.evaluate(
      ({ to, search }) =>
        (window as RouterWindow).__TSR_ROUTER__?.navigate({ to, search }),
      { to: path, search: options.search ?? {} },
    )
    await expect(page).toHaveURL(new RegExp(path), { timeout: 2000 })
  }).toPass()
}
